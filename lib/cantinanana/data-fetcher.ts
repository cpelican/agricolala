import "server-only";
import { MustWeightUnit, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const readingSelect = {
	id: true,
	measuredAt: true,
	mustWeight: true,
	temperatureC: true,
	ph: true,
	sugarGL: true,
} satisfies Prisma.FermentationReadingSelect;

// Newest first; two readings at the same time keep the order they were typed in.
export const readingOrder = [
	{ measuredAt: "desc" },
	{ createdAt: "desc" },
] satisfies Prisma.FermentationReadingOrderByWithRelationInput[];

/** The user's vats, latest first, each with its readings, newest first. */
export function getFermentations(userId: string) {
	return prisma.fermentation.findMany({
		where: { userId },
		select: {
			id: true,
			name: true,
			vintage: true,
			color: true,
			mode: true,
			filledAt: true,
			startObservedAt: true,
			mustWeightUnit: true,
			readings: { select: readingSelect, orderBy: readingOrder },
		},
		orderBy: [{ vintage: "desc" }, { filledAt: "desc" }, { createdAt: "desc" }],
	});
}
export type FermentationListItem = Awaited<
	ReturnType<typeof getFermentations>
>[number];

/** One of the user's vats with its readings and additions, newest first, or null. */
export function getFermentation(id: string, userId: string) {
	return prisma.fermentation.findFirst({
		where: { id, userId },
		select: {
			id: true,
			name: true,
			color: true,
			mode: true,
			standard: true,
			harvestedAt: true,
			filledAt: true,
			startObservedAt: true,
			mustWeightUnit: true,
			volumeL: true,
			grapeHealth: true,
			sorting: true,
			temperatureControl: true,
			optedInAt: true,
			readings: { select: readingSelect, orderBy: readingOrder },
			additions: {
				select: {
					id: true,
					addedAt: true,
					kind: true,
					productName: true,
					dose: true,
					doseUnit: true,
					organic: true,
					adviceLevel: true,
				},
				orderBy: [{ addedAt: "desc" }, { createdAt: "desc" }],
			},
		},
	});
}
export type FermentationDetail = NonNullable<
	Awaited<ReturnType<typeof getFermentation>>
>;

/** The unit a new vat starts with: the one of the last vat created, Babo for the first. */
export async function getDefaultMustWeightUnit(userId: string) {
	const lastLot = await prisma.fermentation.findFirst({
		where: { userId },
		select: { mustWeightUnit: true },
		orderBy: { createdAt: "desc" },
	});
	return lastLot?.mustWeightUnit ?? MustWeightUnit.BABO;
}
