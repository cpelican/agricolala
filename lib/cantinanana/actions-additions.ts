"use server";

import { FermentationStandard, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { toAdditionData } from "./addition-data";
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
import { canRestartWithinDemeter } from "./sugar-test";

/**
 * Brought-in yeast stays within Demeter only if it is certified organic and the vat has
 * stopped with little sugar left. The vat's readings decide, not the page it was sent from.
 */
async function assertRestartWithinDemeter(
	tx: Prisma.TransactionClient,
	lotId: string,
	organic: boolean | undefined,
) {
	const vat = await tx.fermentation.findUniqueOrThrow({
		where: { id: lotId },
		select: {
			color: true,
			mode: true,
			mustWeightUnit: true,
			filledAt: true,
			startObservedAt: true,
			readings: { select: readingSelect, orderBy: readingOrder },
		},
	});
	if (!organic || !canRestartWithinDemeter(vat, new Date())) {
		throw new Error("This yeast is not within Demeter for this vat");
	}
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

/**
 * `advised` names the advice the addition is recorded from. Its level comes from the server's
 * own list, and the vat's standard changes together with the addition, or not at all.
 */
export async function createAddition(
	fermentationId: string,
	input: AdditionInput,
	advised?: AdvisedAddition,
) {
	return await runAsUser("creating addition", (userId) =>
		prisma.$transaction(async (tx) => {
			const lot = await lockOwnLot(tx, fermentationId, userId);
			const addition = additionSchema.parse(input);
			const adviceId = advisedAdditionSchema.optional().parse(advised);
			const advice = adviceId && ADVISED_ADDITIONS[adviceId];

			if (advice && advice.kind !== addition.kind) {
				throw new Error("The addition is not the one advised");
			}
			if (adviceId === "RESTART_YEAST") {
				await assertRestartWithinDemeter(tx, lot.id, addition.organic);
			}
			if (advice?.level === FermentationStandard.ORGANIC) {
				await followOrganicAdvice(tx, lot.id);
			}
			return await tx.fermentationAddition.create({
				data: {
					...toAdditionData(addition),
					adviceLevel: advice?.level,
					fermentationId: lot.id,
				},
				select: { id: true },
			});
		}),
	);
}

// Editing or deleting an addition never changes the vat's standard: what went into an organic
// vat was in it, even if its record is corrected or removed.
export async function updateAddition(additionId: string, input: AdditionInput) {
	await runAsUser("updating addition", async (userId) => {
		const { count } = await prisma.fermentationAddition.updateMany({
			where: { id: idSchema.parse(additionId), fermentation: { userId } },
			data: toAdditionData(additionSchema.parse(input)),
		});
		assertFound(count);
	});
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
