import "server-only";
import { MustWeightUnit, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const readingSelect = {
	id: true,
	measuredAt: true,
	mustWeight: true,
	temperatureC: true,
	ph: true,
	sugarGL: true,
} satisfies Prisma.FermentationReadingSelect;

// Newest first; two readings at the same time keep the order they were typed in.
const readingOrder = [
	{ measuredAt: "desc" },
	{ createdAt: "desc" },
] satisfies Prisma.FermentationReadingOrderByWithRelationInput[];

/** The user's vats of one vintage, latest first, each with its readings, newest first. */
export function getFermentations(userId: string, vintage: number) {
	return prisma.fermentation.findMany({
		where: { userId, vintage },
		select: {
			id: true,
			name: true,
			color: true,
			mode: true,
			filledAt: true,
			startObservedAt: true,
			mustWeightUnit: true,
			readings: { select: readingSelect, orderBy: readingOrder },
		},
		orderBy: [{ filledAt: "desc" }, { createdAt: "desc" }],
	});
}
export type FermentationListItem = Awaited<
	ReturnType<typeof getFermentations>
>[number];

/**
 * The vats of the user's latest vintage. A season runs from one harvest to the next, not
 * to New Year: last autumn's vats stay listed, still fermenting or aging, until a vat of
 * the new harvest is added. `vintage` is null before the first vat.
 */
export async function getSeasonFermentations(userId: string) {
	const latest = await prisma.fermentation.findFirst({
		where: { userId },
		orderBy: { vintage: "desc" },
		select: { vintage: true },
	});
	return latest
		? {
				vintage: latest.vintage,
				vats: await getFermentations(userId, latest.vintage),
			}
		: { vintage: null, vats: [] };
}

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
