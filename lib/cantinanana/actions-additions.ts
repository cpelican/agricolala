"use server";

import {
	type FermentationAddition,
	FermentationAdditionKind,
	FermentationStandard,
	type Prisma,
} from "@prisma/client";
import z from "zod";
import { Errors } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { type AdditionOutcome, toAdditionData } from "./addition-data";
import {
	ADVISED_ADDITIONS,
	type AdvisedAddition,
	advisedAdditionSchema,
} from "./advice-levels";
import { readingOrder, readingSelect } from "./data-fetcher";
import { additionSchema, type AdditionInput } from "./fermentation-schemas";
import {
	assertFound,
	getOwnLot,
	idSchema,
	lockOwnLot,
	runAsUser,
} from "./own-lot";
import { isYeastWithinDemeter } from "./sugar-test";

const standardSchema = z.enum(FermentationStandard).optional();

/** Checks yeast against Demeter's rule with the vat's own saved readings, not the page's. */
async function getYeastCheck(tx: Prisma.TransactionClient, lotId: string) {
	const vat = await tx.fermentation.findUniqueOrThrow({
		where: { id: lotId },
		select: {
			standard: true,
			color: true,
			mode: true,
			mustWeightUnit: true,
			filledAt: true,
			startObservedAt: true,
			readings: { select: readingSelect, orderBy: readingOrder },
		},
	});
	return {
		isBiodynamic: vat.standard === FermentationStandard.BIODYNAMIC,
		isOutsideDemeter: (
			addition: Pick<FermentationAddition, "kind" | "organic" | "addedAt">,
		) =>
			addition.kind === FermentationAdditionKind.YEAST &&
			!isYeastWithinDemeter(vat, addition),
	};
}

/** The level of the advice an addition is recorded from, or null without one. */
function getAdviceLevel(
	advised: AdvisedAddition | undefined,
	kind: FermentationAdditionKind,
) {
	const adviceId = advisedAdditionSchema.optional().parse(advised);
	if (!adviceId) {
		return null;
	}
	const advice = ADVISED_ADDITIONS[adviceId];
	if (advice.kind !== kind) {
		throw new Error("The addition is not the one advised");
	}
	return advice.level;
}

/** Following an organic advice makes the vat organic. The grower must have opted in. */
async function followOrganicAdvice(
	tx: Prisma.TransactionClient,
	lotId: string,
) {
	const { count } = await tx.fermentation.updateMany({
		where: {
			id: lotId,
			OR: [
				{ standard: FermentationStandard.ORGANIC },
				{ optedInAt: { not: null } },
			],
		},
		data: { standard: FermentationStandard.ORGANIC },
	});
	if (count === 0) {
		throw new Error("The organic options are hidden on this vat");
	}
}

/** Applies what the grower said the vat becomes. False if they have not been asked yet. */
async function applyAnswer(
	tx: Prisma.TransactionClient,
	lotId: string,
	answer: FermentationStandard | undefined,
) {
	if (answer === FermentationStandard.ORGANIC) {
		await tx.fermentation.update({
			where: { id: lotId },
			data: { standard: answer },
		});
	}
	return answer !== undefined;
}

/**
 * `advised` names the advice the addition is recorded from. Its level comes from the server's
 * own list. `standard` is the grower's answer about yeast Demeter does not allow. The vat's
 * standard changes together with the addition, or not at all.
 */
export async function createAddition(
	fermentationId: string,
	input: AdditionInput,
	advised?: AdvisedAddition,
	standard?: FermentationStandard,
) {
	return await runAsUser("creating addition", (userId) =>
		prisma.$transaction(async (tx): Promise<AdditionOutcome> => {
			const lot = await lockOwnLot(tx, fermentationId, userId);
			const data = toAdditionData(additionSchema.parse(input));
			const answer = standardSchema.parse(standard);
			const level = getAdviceLevel(advised, data.kind);
			const isOrganicAdvice = level === FermentationStandard.ORGANIC;
			if (isOrganicAdvice) {
				await followOrganicAdvice(tx, lot.id);
			}

			const { isBiodynamic, isOutsideDemeter } = await getYeastCheck(
				tx,
				lot.id,
			);
			const isOutside = isOutsideDemeter(data);
			if (
				isOutside &&
				isBiodynamic &&
				!(await applyAnswer(tx, lot.id, answer))
			) {
				return "ASK_STANDARD";
			}
			await tx.fermentationAddition.create({
				data: {
					...data,
					// Yeast outside the rule did not follow a biodynamic advice.
					adviceLevel: isOutside && !isOrganicAdvice ? null : level,
					fermentationId: lot.id,
				},
			});
			return "SAVED";
		}),
	);
}

// Editing can make a vat organic, when it turns an addition into yeast Demeter does not allow.
// Nothing makes it biodynamic again: what went into an organic vat was in it, even if its
// record is corrected or removed.
export async function updateAddition(
	additionId: string,
	input: AdditionInput,
	standard?: FermentationStandard,
) {
	return await runAsUser("updating addition", (userId) =>
		prisma.$transaction(async (tx): Promise<AdditionOutcome> => {
			const saved = await tx.fermentationAddition.findFirst({
				where: { id: idSchema.parse(additionId), fermentation: { userId } },
			});
			if (!saved) {
				throw new Error(Errors.RESOURCE_NOT_FOUND);
			}
			const data = toAdditionData(additionSchema.parse(input));
			const answer = standardSchema.parse(standard);

			const { isBiodynamic, isOutsideDemeter } = await getYeastCheck(
				tx,
				saved.fermentationId,
			);
			// Yeast that was already outside the rule was settled when it was recorded.
			const leavesRule =
				isBiodynamic && isOutsideDemeter(data) && !isOutsideDemeter(saved);
			if (
				leavesRule &&
				!(await applyAnswer(tx, saved.fermentationId, answer))
			) {
				return "ASK_STANDARD";
			}
			await tx.fermentationAddition.update({
				where: { id: saved.id },
				data: {
					...data,
					...(leavesRule && { adviceLevel: null }),
				},
			});
			return "SAVED";
		}),
	);
}

export async function deleteAddition(additionId: string) {
	await runAsUser("deleting addition", async (userId) => {
		const { count } = await prisma.fermentationAddition.deleteMany({
			where: { id: idSchema.parse(additionId), fermentation: { userId } },
		});
		assertFound(count);
	});
}

/** Shows the options Demeter does not allow, on this vat only. Its standard stays the same. */
export async function showOrganicOptions(fermentationId: string) {
	await runAsUser("showing organic options", async (userId) => {
		const lot = await getOwnLot(prisma, fermentationId, userId);
		// Already shown from another tab or device: the first date is kept.
		await prisma.fermentation.updateMany({
			where: {
				id: lot.id,
				userId,
				standard: FermentationStandard.BIODYNAMIC,
				optedInAt: null,
			},
			data: { optedInAt: new Date() },
		});
	});
}

/** Once the vat is organic there is nothing to hide, and the date is kept. */
export async function hideOrganicOptions(fermentationId: string) {
	await runAsUser("hiding organic options", async (userId) => {
		const lot = await getOwnLot(prisma, fermentationId, userId);
		await prisma.fermentation.updateMany({
			where: {
				id: lot.id,
				userId,
				standard: FermentationStandard.BIODYNAMIC,
			},
			data: { optedInAt: null },
		});
	});
}
