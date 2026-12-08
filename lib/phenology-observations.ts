import {
	CultureType,
	PhenologicalStage,
	type Prisma,
	type PrismaClient,
} from "@prisma/client";
import { Errors } from "@/lib/constants";
import { getStageExpiryCutoff, isObservationExpired } from "./phenology";
import { parcelAccessWhere } from "./parcel-access";

type DbClient = PrismaClient | Prisma.TransactionClient;

// Stage observed on each treated parcel when a treatment is recorded.
export async function createObservationsForParcels(
	db: DbClient,
	{
		parcelIds,
		stage,
		observedAt,
	}: {
		parcelIds: string[];
		stage: PhenologicalStage;
		observedAt: Date;
	},
) {
	return db.phenologyObservation.createMany({
		data: parcelIds.map((parcelId) => ({ parcelId, stage, observedAt })),
	});
}

// Observation made without a treatment (the parcel card's "Update stage").
export async function createStandaloneObservation(
	db: DbClient,
	{
		userId,
		parcelId,
		stage,
		observedAt,
	}: {
		userId: string;
		parcelId: string;
		stage: PhenologicalStage;
		observedAt: Date;
	},
) {
	const parcel = await db.parcel.findFirst({
		where: { id: parcelId, ...parcelAccessWhere(userId) },
		select: { id: true },
	});
	if (!parcel) {
		throw new Error(Errors.RESOURCE_NOT_FOUND);
	}

	return db.phenologyObservation.create({
		data: { parcelId, stage, observedAt },
		select: { id: true, parcelId: true, stage: true, observedAt: true },
	});
}

// Latest non-expired observation per parcel the user is a member of, at `date`. Parcels without
// one have no current stage and are left out.
export async function getCurrentStagesByParcel(
	db: DbClient,
	userId: string,
	date: Date,
) {
	const latest = await db.phenologyObservation.findMany({
		where: {
			parcel: parcelAccessWhere(userId),
			observedAt: { lte: date, gte: getStageExpiryCutoff(date) },
		},
		orderBy: [{ observedAt: "desc" }, { createdAt: "desc" }],
		distinct: ["parcelId"],
		select: { parcelId: true, stage: true, observedAt: true },
	});
	return latest.filter(
		(observation) => !isObservationExpired(observation, date),
	);
}

export type CurrentParcelStage = Awaited<
	ReturnType<typeof getCurrentStagesByParcel>
>[number];

// Every observation of the user's member parcels that can give a stage to a date in
// [from, to], i.e. including the expiry window before `from`. Oldest first.
export async function getObservationsForPeriod(
	db: DbClient,
	userId: string,
	from: Date,
	to: Date,
) {
	return db.phenologyObservation.findMany({
		where: {
			parcel: parcelAccessWhere(userId),
			observedAt: { gte: getStageExpiryCutoff(from), lte: to },
		},
		orderBy: [{ observedAt: "asc" }, { createdAt: "asc" }],
		select: { parcelId: true, stage: true, observedAt: true },
	});
}

// The first time flowering was seen in [from, to] on a vineyard the user is a member of, with
// the parcel that flowered first, or null.
export async function getFirstFlowering(
	db: DbClient,
	userId: string,
	from: Date,
	to: Date,
) {
	return db.phenologyObservation.findFirst({
		where: {
			parcel: { ...parcelAccessWhere(userId), type: CultureType.VINEYARD },
			stage: PhenologicalStage.FLOWERING,
			observedAt: { gte: from, lte: to },
		},
		orderBy: [{ observedAt: "asc" }, { createdAt: "asc" }],
		select: { observedAt: true, parcel: { select: { name: true } } },
	});
}
