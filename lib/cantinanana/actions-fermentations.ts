"use server";

import { FermentationAdditionKind, type MustWeightUnit } from "@prisma/client";
import { Errors } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { toAdditionData } from "./addition-data";
import {
	createFermentationSchema,
	getStandard,
	type CreateFermentationInput,
	mustWeightUnitSchema,
	readingSchema,
	type ReadingInput,
	startSchema,
	type StartInput,
	vatDetailsSchema,
	type VatDetailsInput,
} from "./fermentation-schemas";
import {
	assertFound,
	getEarliestMoment,
	getOwnLot,
	idSchema,
	lockOwnLot,
	runAsUser,
} from "./own-lot";

export async function createFermentation(input: CreateFermentationInput) {
	return await runAsUser("creating fermentation", async (userId) => {
		const { details, mustWeight, temperatureC, ...lot } =
			createFermentationSchema.parse(input);
		const { ph, protection, piedDeCuve, yeast, ...lotDetails } = details ?? {};

		const additions = [
			protection,
			piedDeCuve && {
				...piedDeCuve,
				kind: FermentationAdditionKind.PIED_DE_CUVE,
			},
			// The form asks no date: selected yeast goes in with the must.
			yeast && {
				...yeast,
				kind: FermentationAdditionKind.YEAST,
				addedAt: lot.filledAt,
			},
		].filter((addition) => addition !== undefined);

		return await prisma.fermentation.create({
			data: {
				...lot,
				...lotDetails,
				standard: getStandard(lot.mode, lot.standard),
				userId,
				vintage: lot.harvestedAt.getUTCFullYear(),
				readings: {
					// The baseline of the curve: taken when the vat was filled.
					create: { measuredAt: lot.filledAt, mustWeight, temperatureC, ph },
				},
				additions: { create: additions.map(toAdditionData) },
			},
			select: { id: true },
		});
	});
}

/** What one tap recorded, and whether this tap was the one that wrote it. */
export interface RecordStartResult {
	startObservedAt: Date;
	created: boolean;
}

/** Records that the fermentation has started, now. A start already recorded is kept. */
export async function recordStart(
	fermentationId: string,
): Promise<RecordStartResult> {
	return await runAsUser("recording start", async (userId) => {
		const id = idSchema.parse(fermentationId);
		const startObservedAt = new Date();
		const { count } = await prisma.fermentation.updateMany({
			where: { id, userId, startObservedAt: null },
			data: { startObservedAt },
		});
		if (count === 1) {
			return { startObservedAt, created: true };
		}
		// Another tap, tab or device got there first: keep its moment, and tell the caller
		// there is nothing this tap can undo.
		const lot = await prisma.fermentation.findFirst({
			where: { id, userId },
			select: { startObservedAt: true },
		});
		if (!lot?.startObservedAt) {
			throw new Error(Errors.RESOURCE_NOT_FOUND);
		}
		return { startObservedAt: lot.startObservedAt, created: false };
	});
}

export async function updateStart(fermentationId: string, input: StartInput) {
	await runAsUser("updating start", async (userId) => {
		const lot = await getOwnLot(prisma, fermentationId, userId);
		const { count } = await prisma.fermentation.updateMany({
			where: { id: lot.id, userId },
			data: startSchema(getEarliestMoment(lot.filledAt)).parse(input),
		});
		assertFound(count);
	});
}

/** `expected` makes Undo clear only the moment its own tap recorded. */
export async function removeStart(
	fermentationId: string,
	expected?: Date | null,
) {
	await runAsUser("removing start", async (userId) => {
		const { count } = await prisma.fermentation.updateMany({
			where: {
				id: idSchema.parse(fermentationId),
				userId,
				...(expected ? { startObservedAt: expected } : {}),
			},
			data: { startObservedAt: null },
		});
		assertFound(count);
	});
}

/**
 * `unit` is only for a vat left without readings, which can change unit. Once it has
 * one, any other unit than the vat's is refused.
 */
export async function createReading(
	fermentationId: string,
	input: ReadingInput,
	unit?: MustWeightUnit,
) {
	return await runAsUser("creating reading", (userId) =>
		prisma.$transaction(async (tx) => {
			// One at a time per vat: two first readings must not save two units.
			const lot = await lockOwnLot(tx, fermentationId, userId);
			const mustWeightUnit = mustWeightUnitSchema.parse(
				unit ?? lot.mustWeightUnit,
			);
			const reading = readingSchema(
				mustWeightUnit,
				getEarliestMoment(lot.filledAt),
			).parse(input);

			if (mustWeightUnit !== lot.mustWeightUnit) {
				const { count } = await tx.fermentation.updateMany({
					where: { id: lot.id, readings: { none: {} } },
					data: { mustWeightUnit },
				});
				if (count === 0) {
					throw new Error("The unit is fixed once the vat has readings");
				}
			}
			return await tx.fermentationReading.create({
				data: { ...reading, fermentationId: lot.id },
				select: { id: true },
			});
		}),
	);
}

export async function updateReading(readingId: string, input: ReadingInput) {
	await runAsUser("updating reading", async (userId) => {
		const where = {
			id: idSchema.parse(readingId),
			fermentation: { userId },
		};
		const current = await prisma.fermentationReading.findFirst({
			where,
			select: {
				fermentation: { select: { mustWeightUnit: true, filledAt: true } },
			},
		});
		if (!current) {
			throw new Error(Errors.RESOURCE_NOT_FOUND);
		}
		const { measuredAt, mustWeight, temperatureC, ph, sugarGL } = readingSchema(
			current.fermentation.mustWeightUnit,
			getEarliestMoment(current.fermentation.filledAt),
		).parse(input);

		const { count } = await prisma.fermentationReading.updateMany({
			where,
			// null, not undefined: a measure emptied in the dialog is erased.
			data: {
				measuredAt,
				mustWeight: mustWeight ?? null,
				temperatureC: temperatureC ?? null,
				ph: ph ?? null,
				sugarGL: sugarGL ?? null,
			},
		});
		assertFound(count);
	});
}

export async function deleteReading(readingId: string) {
	await runAsUser("deleting reading", async (userId) => {
		const { count } = await prisma.fermentationReading.deleteMany({
			where: { id: idSchema.parse(readingId), fermentation: { userId } },
		});
		assertFound(count);
	});
}

export async function updateVatDetails(
	fermentationId: string,
	input: VatDetailsInput,
) {
	await runAsUser("updating vat details", async (userId) => {
		const { count } = await prisma.fermentation.updateMany({
			where: { id: idSchema.parse(fermentationId), userId },
			data: vatDetailsSchema.parse(input),
		});
		assertFound(count);
	});
}
