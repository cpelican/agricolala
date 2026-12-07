import {
	CultureType,
	type Prisma,
	PrismaClient,
	TreatmentStatus,
} from "@prisma/client";
import { dirname, join } from "node:path";
import { mkdir } from "node:fs/promises";
import { seedReferenceData } from "../../prisma/seed";

const prisma = new PrismaClient();

export const authStatePath = join(process.cwd(), "e2e", ".auth", "user.json");

export const e2eUser = {
	email: process.env.TEST_USER_EMAIL ?? "playwright@agricolala.test",
	password: process.env.TEST_USER_PASSWORD ?? "playwright-local-password",
} as const;

export const seededParcel = {
	name: "E2E Vineyard",
	latitude: 44.1461,
	longitude: 9.6543,
	altitude: 120,
	width: 20,
	height: 20,
} as const;

const APRIL_TREATMENT_DAYS = [2, 9, 16, 23] as const;
const COPPER_PRODUCT_COPPER_FRACTION = 0.25;
const TYPICAL_SEASON_TREATMENT_COUNT = 10;
const MAX_COPPER_KG_PER_HA = 4;
const PARCEL_AREA_M2 = seededParcel.width * seededParcel.height;
const maxCopperGramsPerSeason =
	(MAX_COPPER_KG_PER_HA * 1_000 * PARCEL_AREA_M2) / 10_000;
// 10 x 64g product at 25% copper on 400m2 = 160g copper/year, or 4kg/ha.
// This fixture seeds only 4 April treatments, so the dashboard starts at 1.6kg/ha.
const COPPER_PRODUCT_DOSE_GRAMS =
	maxCopperGramsPerSeason /
	TYPICAL_SEASON_TREATMENT_COUNT /
	COPPER_PRODUCT_COPPER_FRACTION;
const totalCopperProductDoseGrams =
	APRIL_TREATMENT_DAYS.length * COPPER_PRODUCT_DOSE_GRAMS;
const totalCopperGrams =
	totalCopperProductDoseGrams * COPPER_PRODUCT_COPPER_FRACTION;
const totalCopperPerHaGrams = (totalCopperGrams * 10_000) / PARCEL_AREA_M2;

const monthlyCopperChartKg = [
	0,
	0,
	0,
	totalCopperGrams / 1_000,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
] as const;

export const additionalTreatmentProductGrams = 50;
const additionalTreatmentPureCopperGrams =
	additionalTreatmentProductGrams * COPPER_PRODUCT_COPPER_FRACTION;

// The chart plots null for months after the current one (no data yet).
function hideFutureMonths(values: readonly number[]): (number | null)[] {
	const currentMonth = new Date().getMonth();
	return values.map((value, index) => (index > currentMonth ? null : value));
}

export function expectedCopperChartKg() {
	return hideFutureMonths(monthlyCopperChartKg);
}

export function expectedCopperChartKgAfterAdditionalTreatment() {
	const monthIndex = new Date().getMonth();
	const additionalKg = additionalTreatmentPureCopperGrams / 1_000;

	return hideFutureMonths(
		monthlyCopperChartKg.map((value, index) =>
			index === monthIndex ? value + additionalKg : value,
		),
	);
}

// Liquid product: seeded "Olio essenziale di arancio dolce" is entered in ml,
// weighs 0.9 kg/L and contains 20% pure sweet orange essential oil.
export const orangeOilProduct = {
	name: "Olio essenziale di arancio dolce",
	substanceName: "Olio essenziale di arancio dolce",
	substanceLabel: "Sweet orange essential oil",
	kgPerLiter: 0.9,
	pureSubstanceFraction: 0.2,
} as const;

export const additionalTreatmentOrangeOilMl = 100;
// 100 ml × 0.9 g/ml = 90 g of product → 90 g × 20% = 18 g of pure orange oil.
const orangeOilProductGrams =
	additionalTreatmentOrangeOilMl * orangeOilProduct.kgPerLiter;
const orangeOilPureGrams =
	orangeOilProductGrams * orangeOilProduct.pureSubstanceFraction;

/** Yearly total on the chart (kg of pure substance, not of product). */
export const expectedOrangeOilChartTotalKg = orangeOilPureGrams / 1_000;

// Mirrors CumulatedDoseSection's formatNumber: "en" locale, up to 2 decimals,
// thousands separators, trailing zeros stripped.
function formatGrams(value: number): string {
	return value.toLocaleString("en", { maximumFractionDigits: 2 });
}

// Mirrors CumulatedDoseSection's formatKgPerHa: 3 decimals below 1 kg/ha, else 2.
function formatKgPerHaFromGrams(gramsPerHa: number): string {
	const kgPerHa = gramsPerHa / 1_000;
	return kgPerHa.toLocaleString("en", {
		maximumFractionDigits: kgPerHa < 1 ? 3 : 2,
	});
}

export function expectedDashboardCopperLabelsAfterAdditionalTreatment() {
	const pureGrams = totalCopperGrams + additionalTreatmentPureCopperGrams;
	const pureGramsPerHa = (pureGrams * 10_000) / PARCEL_AREA_M2;
	const productGrams =
		totalCopperProductDoseGrams + additionalTreatmentProductGrams;

	return {
		productValue: `${formatGrams(productGrams)} g`,
		activeSubstanceValue: `${formatKgPerHaFromGrams(pureGramsPerHa)} kg/ha`,
	};
}

export function expectedDashboardOrangeOilLabelsAfterTreatment() {
	const pureGramsPerHa = (orangeOilPureGrams * 10_000) / PARCEL_AREA_M2;

	return {
		productValue: `${formatGrams(orangeOilProductGrams)} g`,
		activeSubstanceValue: `${formatKgPerHaFromGrams(pureGramsPerHa)} kg/ha`,
	};
}

export async function ensureAuthStateDirectory() {
	await mkdir(dirname(authStatePath), { recursive: true });
}

function assertSafeE2eDatabase() {
	const databaseUrl = process.env.DATABASE_URL ?? "";
	const { databaseName, hostname, isSafe } =
		parseE2eDatabaseSafety(databaseUrl);

	if (!isSafe) {
		throw new Error(
			`Refusing to reset database host "${hostname}" and database "${databaseName}". Playwright e2e resets are limited to localhost/127.0.0.1 on port 5434, local database names containing "e2e", native socket Postgres (e.g. agraria_e2e), or the "postgres-e2e" Docker host.`,
		);
	}
}

function parseE2eDatabaseSafety(databaseUrl: string) {
	try {
		const url = new URL(databaseUrl);
		const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
		const databaseName = decodeURIComponent(url.pathname.replace(/^\//, ""));
		const protocol = url.protocol.replace(":", "");
		const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
		const dockerE2eHosts = new Set(["postgres-e2e"]);
		const isPostgres = protocol === "postgresql" || protocol === "postgres";
		const isLocalE2ePort = localHosts.has(hostname) && url.port === "5434";
		const isLocalE2eDatabase =
			localHosts.has(hostname) && databaseName.toLowerCase().includes("e2e");
		const isDockerE2eHost = dockerE2eHosts.has(hostname);

		return {
			databaseName,
			hostname,
			isSafe:
				isPostgres && (isLocalE2ePort || isLocalE2eDatabase || isDockerE2eHost),
		};
	} catch {
		return {
			databaseName: "unknown",
			hostname: "invalid-url",
			isSafe: false,
		};
	}
}

type E2eTx = Prisma.TransactionClient;

async function wipeE2eDatabase(tx: E2eTx) {
	await tx.productApplication.deleteMany();
	await tx.treatment.deleteMany();
	await tx.parcelSubstanceAggregation.deleteMany();
	await tx.userSubstanceAggregation.deleteMany();
	await tx.parcelMember.deleteMany();
	await tx.parcel.deleteMany();
	await tx.session.deleteMany();
	await tx.accessRequest.deleteMany();
	await tx.adminUser.deleteMany();
	await tx.account.deleteMany();
	await tx.user.deleteMany();
	await tx.substanceDose.deleteMany();
	await tx.product.deleteMany();
	await tx.disease.deleteMany();
	await tx.substance.deleteMany();
}

async function createE2eUser(tx: E2eTx) {
	return await tx.user.upsert({
		where: { email: e2eUser.email },
		update: {
			emailVerified: new Date(),
			isAuthorized: true,
			locale: "en",
			name: "Playwright User",
			tosAcceptedAt: new Date(),
		},
		create: {
			email: e2eUser.email,
			emailVerified: new Date(),
			isAuthorized: true,
			locale: "en",
			name: "Playwright User",
			tosAcceptedAt: new Date(),
		},
	});
}

/** User and reference catalog only — no parcels (map / geolocation specs). */
export async function seedE2eDataNoParcels() {
	assertSafeE2eDatabase();

	await prisma.$transaction(async (tx) => {
		await wipeE2eDatabase(tx);
		await createE2eUser(tx);
		await seedReferenceData(tx);
	});
}

/** One parcel, no treatments (second-parcel map spec). */
export async function seedE2eDataOneParcel() {
	assertSafeE2eDatabase();

	await prisma.$transaction(async (tx) => {
		await wipeE2eDatabase(tx);
		const user = await createE2eUser(tx);
		await seedReferenceData(tx);
		await tx.parcel.create({
			data: {
				...seededParcel,
				type: CultureType.VINEYARD,
				userId: user.id,
				members: { create: { userId: user.id } },
			},
		});
	});
}

export async function seedE2eData() {
	assertSafeE2eDatabase();

	const year = new Date().getFullYear();
	const monthlyCopperGrams = [
		0,
		0,
		0,
		totalCopperGrams,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
		0,
	] as const;

	await prisma.$transaction(async (tx) => {
		await wipeE2eDatabase(tx);

		const user = await createE2eUser(tx);

		const { copper, copperProduct, peronospora } = await seedReferenceData(tx);

		const parcel = await tx.parcel.create({
			data: {
				...seededParcel,
				type: CultureType.VINEYARD,
				userId: user.id,
				members: { create: { userId: user.id } },
			},
		});

		for (const day of APRIL_TREATMENT_DAYS) {
			const treatment = await tx.treatment.create({
				data: {
					appliedDate: new Date(Date.UTC(year, 3, day, 12)),
					diseaseIds: [peronospora.id],
					parcelId: parcel.id,
					status: TreatmentStatus.DONE,
					userId: user.id,
					waterDose: 10,
				},
			});

			await tx.productApplication.create({
				data: {
					dose: COPPER_PRODUCT_DOSE_GRAMS,
					productId: copperProduct.id,
					treatmentId: treatment.id,
				},
			});
		}

		await tx.userSubstanceAggregation.create({
			data: {
				applicationCount: 4,
				monthlyData: [...monthlyCopperGrams],
				substanceId: copper.id,
				substanceName: copper.name,
				totalDoseOfProduct: totalCopperProductDoseGrams,
				totalUsedOfPureActiveSubstance: totalCopperGrams,
				totalUsedOfPureActiveSubstancePerHa: totalCopperPerHaGrams,
				userId: user.id,
				year,
			},
		});

		await tx.parcelSubstanceAggregation.create({
			data: {
				applicationCount: 4,
				monthlyData: [...monthlyCopperGrams],
				parcelId: parcel.id,
				substanceId: copper.id,
				substanceName: copper.name,
				totalDoseOfProduct: totalCopperProductDoseGrams,
				totalUsedOfPureActiveSubstance: totalCopperGrams,
				totalUsedOfPureActiveSubstancePerHa: totalCopperPerHaGrams,
				year,
			},
		});
	});
}

/** Another grower who created a parcel and shared it with the e2e user (issue #74). */
export const sharedParcelOwner = {
	email: "partner@agricolala.test",
	name: "Bea Partner",
} as const;

export const sharedParcel = {
	...seededParcel,
	name: "Shared Vineyard",
	latitude: 44.1471,
	longitude: 9.6553,
} as const;

/** `seedE2eData`, plus a parcel created by `sharedParcelOwner`, shared with the e2e
 * user, with one done treatment recorded by its creator. */
export async function seedE2eDataWithSharedParcel() {
	await seedE2eData();

	const year = new Date().getFullYear();
	await prisma.$transaction(async (tx) => {
		const e2eAccount = await tx.user.findUniqueOrThrow({
			where: { email: e2eUser.email },
			select: { id: true },
		});
		// Reference rows seeded by seedE2eData (seedReferenceData).
		const copperProduct = await tx.product.findFirstOrThrow({
			where: { name: "Pasta cafaro" },
			select: { id: true },
		});
		const peronospora = await tx.disease.findFirstOrThrow({
			where: { name: "Peronospora" },
			select: { id: true },
		});
		const owner = await tx.user.create({
			data: {
				...sharedParcelOwner,
				emailVerified: new Date(),
				isAuthorized: true,
				locale: "en",
				tosAcceptedAt: new Date(),
			},
		});
		await tx.parcel.create({
			data: {
				...sharedParcel,
				type: CultureType.VINEYARD,
				userId: owner.id,
				members: {
					create: [{ userId: owner.id }, { userId: e2eAccount.id }],
				},
				treatments: {
					create: {
						appliedDate: new Date(Date.UTC(year, 3, 5, 12)),
						diseaseIds: [peronospora.id],
						status: TreatmentStatus.DONE,
						userId: owner.id,
						waterDose: 10,
						productApplications: {
							create: {
								dose: COPPER_PRODUCT_DOSE_GRAMS,
								productId: copperProduct.id,
							},
						},
					},
				},
			},
		});
	});
}

/** A second account, still waiting to be opened (signs in via `pendingUserContext`). */
export const pendingE2eUser = {
	email: "pending@agricolala.test",
	name: "Pending Grower",
} as const;

export const pendingE2eUserIntroduction =
	"Hi! I tend a small Vermentino vineyard near Sarzana and would love to log my treatments.";

/** Seeds the waiting account, optionally with its request already sent, and makes the
 * main e2e user an admin (AdminUser) so it can approve it. */
export async function seedPendingE2eUser({
	withRequest = false,
}: {
	withRequest?: boolean;
} = {}) {
	assertSafeE2eDatabase();

	return await prisma.$transaction(async (tx) => {
		const user = await tx.user.create({
			data: {
				...pendingE2eUser,
				emailVerified: new Date(),
				isAuthorized: false,
				locale: "en",
				tosAcceptedAt: new Date(),
				accessRequest: withRequest
					? { create: { message: pendingE2eUserIntroduction } }
					: undefined,
			},
		});
		await tx.adminUser.create({ data: { email: e2eUser.email } });
		return user;
	});
}

/** Opens the waiting account, as an approval does. */
export async function openPendingE2eUser() {
	assertSafeE2eDatabase();

	await prisma.user.update({
		where: { email: pendingE2eUser.email },
		data: { isAuthorized: true },
	});
}

export async function getPendingE2eUserAccess() {
	return await prisma.user.findUniqueOrThrow({
		where: { email: pendingE2eUser.email },
		select: { isAuthorized: true, accessRequest: true },
	});
}

export async function disconnectE2ePrisma() {
	await prisma.$disconnect();
}
