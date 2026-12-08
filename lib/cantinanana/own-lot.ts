import "server-only";
import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import z from "zod";
import { Errors, isAccessError } from "@/lib/constants";
import { getCantinananaSession } from "./require-access";

// What the cellar actions share. Not in their files: everything these export can be called
// from the browser.

export const idSchema = z.string().min(1);

// Readings and the start count from any time on the day the vat was filled. The dialogs check
// the grower's own day; the server does not know it, so it allows one day (25 h when clocks change).
export const getEarliestMoment = (filledAt: Date) =>
	new Date(filledAt.getTime() - 25 * 60 * 60 * 1000);

// Checks access, runs the change for the signed-in user, then refreshes Cantinanana's pages.
export async function runAsUser<Result>(
	description: string,
	change: (userId: string) => Promise<Result>,
) {
	const session = await getCantinananaSession();
	if (!session) {
		throw new Error(Errors.ACCESS_DENIED);
	}

	try {
		const result = await change(session.user.id);
		revalidatePath("/[lang]/(cantinanana)/cantinanana", "layout");
		return result;
	} catch (error) {
		console.error(`Error ${description}`, error);
		if (isAccessError(error)) {
			throw error;
		}
		throw new Error(Errors.INTERNAL_SERVER);
	}
}

export function assertFound(count: number) {
	if (count === 0) {
		throw new Error(Errors.RESOURCE_NOT_FOUND);
	}
}

export async function getOwnLot(
	db: Prisma.TransactionClient,
	fermentationId: string,
	userId: string,
) {
	const lot = await db.fermentation.findFirst({
		where: { id: idSchema.parse(fermentationId), userId },
		select: { id: true, mustWeightUnit: true, filledAt: true },
	});
	if (!lot) {
		throw new Error(Errors.RESOURCE_NOT_FOUND);
	}
	return lot;
}

/** Until the transaction ends, other changes that lock the same vat wait. */
export async function lockOwnLot(
	tx: Prisma.TransactionClient,
	fermentationId: string,
	userId: string,
) {
	await tx.$queryRaw`
		SELECT "id" FROM "Fermentation"
		WHERE "id" = ${idSchema.parse(fermentationId)} AND "userId" = ${userId}
		FOR UPDATE`;
	return await getOwnLot(tx, fermentationId, userId);
}
