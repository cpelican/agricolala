import {
	DoseUnit,
	FermentationAdditionKind,
	FermentationMode,
	FermentationStandard,
	MustWeightUnit,
	type PrismaClient,
	type User,
	WineColor,
} from "@prisma/client";
import { getServerSession } from "next-auth/next";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Errors } from "@/lib/constants";
import { cleanDatabase } from "@/test/setup-utilities";
import { getTestPrisma } from "@/test/test-prisma-client";
import {
	createAddition,
	deleteAddition,
	hideOrganicOptions,
	showOrganicOptions,
	updateAddition,
} from "./actions-additions";
import {
	createFermentation,
	createReading,
	deleteReading,
	recordStart,
	removeStart,
	updateReading,
	updateStart,
	updateVatDetails,
} from "./actions-fermentations";
import {
	getDefaultMustWeightUnit,
	getFermentation,
	getFermentations,
} from "./data-fetcher";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));

const signInAs = (user: User) => {
	vi.mocked(getServerSession).mockResolvedValue({
		expires: new Date(Date.now() + 60_000).toISOString(),
		user: { ...user, locale: "en" },
	});
};

const filledAt = new Date("2026-09-20T10:00:00Z");
const measuredAt = new Date("2026-09-21T08:00:00Z");

// The required answers only, with the default mode and standard.
const requiredAnswers = {
	name: "Vat 1",
	color: WineColor.RED,
	harvestedAt: "2026-09-19",
	filledAt,
	mustWeightUnit: MustWeightUnit.BABO,
	mustWeight: 21.5,
	temperatureC: 20,
};

describe("[Integration] fermentation actions", () => {
	let prisma: PrismaClient;
	let owner: User;
	let otherGrower: User;

	const createUser = (email: string, isAuthorized = true) =>
		prisma.user.create({ data: { email, isAuthorized } });

	const getOwnVat = async (id: string) => {
		const vat = await getFermentation(id, owner.id);
		expect(vat).not.toBeNull();
		return vat!;
	};

	beforeEach(async () => {
		vi.stubEnv(
			"CANTINANANA_BETA_EMAILS",
			"owner@example.com, other@example.com, waiting@example.com",
		);
		// The actions log every refusal.
		vi.spyOn(console, "error").mockImplementation(() => {});
		prisma = getTestPrisma();
		await cleanDatabase();
		owner = await createUser("owner@example.com");
		otherGrower = await createUser("other@example.com");
		signInAs(owner);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	describe("creating a vat", () => {
		test("needs only the required answers", async () => {
			const { id } = await createFermentation(requiredAnswers);

			const vat = await prisma.fermentation.findUniqueOrThrow({
				where: { id },
				include: { readings: true, additions: true },
			});
			expect(vat).toMatchObject({
				userId: owner.id,
				name: "Vat 1",
				vintage: 2026,
				mode: FermentationMode.SPONTANEOUS,
				standard: FermentationStandard.BIODYNAMIC,
				harvestedAt: new Date("2026-09-19T00:00:00Z"),
				filledAt,
				startObservedAt: null,
				volumeL: null,
				grapeHealth: null,
				additions: [],
			});
			expect(vat.readings).toHaveLength(1);
			expect(vat.readings[0]).toMatchObject({
				measuredAt: filledAt,
				mustWeight: 21.5,
				temperatureC: 20,
				ph: null,
			});
		});

		test("saves the details, the metabisulfite as SO₂ and the pH on the first reading", async () => {
			const { id } = await createFermentation({
				...requiredAnswers,
				mode: FermentationMode.PIED_DE_CUVE,
				details: {
					volumeL: 1200,
					grapeHealth: "SOME_ROT",
					ph: 3.3,
					protection: {
						kind: "SO2",
						addedAt: filledAt,
						dose: 10,
						so2Form: "METABISULFITE",
					},
					piedDeCuve: { addedAt: new Date("2026-09-15T10:00:00Z"), dose: 5 },
				},
			});

			const vat = await getOwnVat(id);
			expect(vat).toMatchObject({ volumeL: 1200, grapeHealth: "SOME_ROT" });
			expect(vat.readings[0].ph).toBe(3.3);
			expect(vat.additions).toMatchObject([
				{
					kind: FermentationAdditionKind.SO2,
					dose: 5.76,
					doseUnit: DoseUnit.G_PER_HL,
				},
				{
					kind: FermentationAdditionKind.PIED_DE_CUVE,
					dose: 5,
					doseUnit: DoseUnit.PERCENT_VOLUME,
				},
			]);
		});

		test("saves the selected yeast with the must", async () => {
			const { id } = await createFermentation({
				...requiredAnswers,
				mode: FermentationMode.INOCULATED,
				details: { yeast: { productName: "Yeast A", dose: 20, organic: true } },
			});

			expect((await getOwnVat(id)).additions).toMatchObject([
				{
					kind: FermentationAdditionKind.YEAST,
					addedAt: filledAt,
					productName: "Yeast A",
					dose: 20,
					organic: true,
				},
			]);
		});

		test.each([
			{
				mode: FermentationMode.SPONTANEOUS,
				details: { piedDeCuve: { addedAt: filledAt, dose: 5 } },
			},
			{
				mode: FermentationMode.PIED_DE_CUVE,
				details: { yeast: { dose: 20 } },
			},
			{
				mode: FermentationMode.INOCULATED,
				details: { piedDeCuve: { addedAt: filledAt } },
			},
		])("refuses another mode's details: $mode", async ({ mode, details }) => {
			await expect(
				createFermentation({ ...requiredAnswers, mode, details }),
			).rejects.toThrow(Errors.INTERNAL_SERVER);
			expect(await prisma.fermentation.count()).toBe(0);
		});

		test("saves SO₂ without a dose", async () => {
			const { id } = await createFermentation({
				...requiredAnswers,
				details: {
					protection: { kind: "SO2", addedAt: filledAt, so2Form: "SO2" },
				},
			});
			expect((await getOwnVat(id)).additions).toMatchObject([
				{ kind: FermentationAdditionKind.SO2, dose: null, doseUnit: null },
			]);
		});

		test.each([
			{ why: "a mistyped year", filled: "0026-09-20T10:00:00Z" },
			{ why: "weeks before the picking", filled: "2026-08-20T10:00:00Z" },
		])("refuses a filling date with $why", async ({ filled }) => {
			await expect(
				createFermentation({ ...requiredAnswers, filledAt: new Date(filled) }),
			).rejects.toThrow(Errors.INTERNAL_SERVER);
			expect(await prisma.fermentation.count()).toBe(0);
		});

		test("can be filled before the last picking day", async () => {
			await createFermentation({
				...requiredAnswers,
				filledAt: new Date("2026-09-15T10:00:00Z"),
			});
			expect(await prisma.fermentation.count()).toBe(1);
		});

		test("starts from the unit of the last vat, Babo for the first", async () => {
			expect(await getDefaultMustWeightUnit(owner.id)).toBe(
				MustWeightUnit.BABO,
			);
			const { id } = await createFermentation({
				...requiredAnswers,
				mustWeightUnit: MustWeightUnit.DENSITY,
				mustWeight: 1090,
			});
			expect((await getOwnVat(id)).readings[0].mustWeight).toBe(1.09);
			expect(await getDefaultMustWeightUnit(owner.id)).toBe(
				MustWeightUnit.DENSITY,
			);
			expect(await getDefaultMustWeightUnit(otherGrower.id)).toBe(
				MustWeightUnit.BABO,
			);
		});
	});

	describe("with a vat", () => {
		let vatId: string;
		let readingId: string;
		let additionId: string;
		const addition = {
			kind: FermentationAdditionKind.YEAST_HULLS,
			addedAt: measuredAt,
			dose: 30,
		};

		beforeEach(async () => {
			vatId = (await createFermentation(requiredAnswers)).id;
			readingId = (await getOwnVat(vatId)).readings[0].id;
			additionId = (await createAddition(vatId, addition)).id;
		});

		// Every action that touches an existing vat.
		const getChanges = () => [
			() => createReading(vatId, { measuredAt, mustWeight: 18 }),
			() => updateReading(readingId, { measuredAt, mustWeight: 1 }),
			() => deleteReading(readingId),
			() => createAddition(vatId, addition),
			() => updateAddition(additionId, { ...addition, dose: 1 }),
			() => deleteAddition(additionId),
			() => recordStart(vatId),
			() => updateStart(vatId, { startObservedAt: measuredAt }),
			() => removeStart(vatId),
			() => createAddition(vatId, addition, "YEAST_HULLS"),
			() => showOrganicOptions(vatId),
			() => hideOrganicOptions(vatId),
			() => updateVatDetails(vatId, { volumeL: 500 }),
		];

		test("another grower cannot see or change it", async () => {
			const before = await getOwnVat(vatId);
			signInAs(otherGrower);

			expect(await getFermentations(otherGrower.id)).toEqual([]);
			expect(await getFermentation(vatId, otherGrower.id)).toBeNull();
			for (const change of getChanges()) {
				await expect(change()).rejects.toThrow(Errors.RESOURCE_NOT_FOUND);
			}
			expect(await getOwnVat(vatId)).toEqual(before);
		});

		test.each([
			{ who: "an account that waits for approval", isAuthorized: false },
			{ who: "a grower outside the beta", isAuthorized: true },
		])("refuses $who", async ({ isAuthorized }) => {
			const before = await getOwnVat(vatId);
			// Their own vat: only the account is refused.
			vi.stubEnv(
				"CANTINANANA_BETA_EMAILS",
				isAuthorized ? "someone@example.com" : owner.email,
			);
			signInAs({ ...owner, isAuthorized });

			await expect(createFermentation(requiredAnswers)).rejects.toThrow(
				Errors.ACCESS_DENIED,
			);
			for (const change of getChanges()) {
				await expect(change()).rejects.toThrow(Errors.ACCESS_DENIED);
			}
			expect(await getOwnVat(vatId)).toEqual(before);
		});

		test("refuses a signed-out visitor", async () => {
			vi.mocked(getServerSession).mockResolvedValue(null);
			for (const change of getChanges()) {
				await expect(change()).rejects.toThrow(Errors.ACCESS_DENIED);
			}
		});

		test("adds, edits and deletes a reading", async () => {
			const { id } = await createReading(vatId, {
				measuredAt,
				mustWeight: -1.2,
				temperatureC: 24,
			});
			await updateReading(id, { measuredAt, mustWeight: -1.4, sugarGL: 2 });

			const [latest] = (await getOwnVat(vatId)).readings;
			expect(latest).toEqual({
				id,
				measuredAt,
				mustWeight: -1.4,
				// Emptied in the dialog, so erased.
				temperatureC: null,
				ph: null,
				sugarGL: 2,
			});

			await deleteReading(id);
			expect((await getOwnVat(vatId)).readings.map((r) => r.id)).toEqual([
				readingId,
			]);
		});

		test("refuses an empty, future or impossible reading", async () => {
			for (const reading of [
				{ measuredAt },
				{ measuredAt: new Date(Date.now() + 86_400_000), mustWeight: 18 },
				{ measuredAt: new Date("0026-09-21T08:00:00Z"), mustWeight: 18 },
				{ measuredAt, mustWeight: 1090 },
			]) {
				await expect(createReading(vatId, reading)).rejects.toThrow(
					Errors.INTERNAL_SERVER,
				);
			}
			expect((await getOwnVat(vatId)).readings).toHaveLength(1);
		});

		test("keeps its unit while it has readings", async () => {
			const inDensity = { measuredAt, mustWeight: 1085 };
			await expect(
				createReading(vatId, inDensity, MustWeightUnit.DENSITY),
			).rejects.toThrow(Errors.INTERNAL_SERVER);
			expect(await getOwnVat(vatId)).toMatchObject({
				mustWeightUnit: MustWeightUnit.BABO,
				readings: [{ id: readingId }],
			});

			await deleteReading(readingId);
			await createReading(vatId, inDensity, MustWeightUnit.DENSITY);
			expect(await getOwnVat(vatId)).toMatchObject({
				mustWeightUnit: MustWeightUnit.DENSITY,
				readings: [{ mustWeight: 1.085 }],
			});
		});

		test("takes a reading on the day it was filled, not before", async () => {
			const sameMorning = new Date("2026-09-20T06:00:00Z");
			const daysBefore = new Date("2026-09-17T08:00:00Z");
			const { id } = await createReading(vatId, {
				measuredAt: sameMorning,
				mustWeight: 21.8,
			});
			await expect(
				createReading(vatId, { measuredAt: daysBefore, mustWeight: 22 }),
			).rejects.toThrow(Errors.INTERNAL_SERVER);
			await expect(
				updateReading(id, { measuredAt: daysBefore, mustWeight: 21.8 }),
			).rejects.toThrow(Errors.INTERNAL_SERVER);

			expect(
				(await getOwnVat(vatId)).readings.map((r) => r.measuredAt),
			).toEqual([filledAt, sameMorning]);
		});

		test("records the start now, and keeps it on a second tap", async () => {
			const before = Date.now();
			const first = await recordStart(vatId);
			const { startObservedAt } = await getOwnVat(vatId);
			expect(startObservedAt?.getTime()).toBeGreaterThanOrEqual(before);
			expect(startObservedAt?.getTime()).toBeLessThanOrEqual(Date.now());
			expect(first).toEqual({ startObservedAt, created: true });

			const second = await recordStart(vatId);
			expect(second).toEqual({ startObservedAt, created: false });
			expect((await getOwnVat(vatId)).startObservedAt).toEqual(startObservedAt);
		});

		test("undo clears only the moment its own tap recorded", async () => {
			const { startObservedAt } = await recordStart(vatId);
			expect(startObservedAt).not.toBeNull();

			const stale = new Date((startObservedAt?.getTime() ?? 0) - 1000);
			await expect(removeStart(vatId, stale)).rejects.toThrow(
				Errors.RESOURCE_NOT_FOUND,
			);
			expect((await getOwnVat(vatId)).startObservedAt).toEqual(startObservedAt);

			await removeStart(vatId, startObservedAt);
			expect((await getOwnVat(vatId)).startObservedAt).toBeNull();
		});

		test("a missing vat cannot record a start", async () => {
			await expect(recordStart("does-not-exist")).rejects.toThrow(
				Errors.RESOURCE_NOT_FOUND,
			);
		});

		test("corrects and removes the start without moving day 0", async () => {
			await recordStart(vatId);
			// The same day, before the time kept for the filling.
			const sameMorning = new Date("2026-09-20T06:00:00Z");
			await updateStart(vatId, { startObservedAt: sameMorning });
			expect(await getOwnVat(vatId)).toMatchObject({
				filledAt,
				startObservedAt: sameMorning,
			});

			await removeStart(vatId);
			expect(await getOwnVat(vatId)).toMatchObject({
				filledAt,
				startObservedAt: null,
			});
		});

		test.each([
			{ why: "in the future", date: () => new Date(Date.now() + 3_600_000) },
			{
				why: "before the must went into the vat",
				date: () => new Date("2026-09-18T10:00:00Z"),
			},
		])("refuses a start $why", async ({ date }) => {
			await expect(
				updateStart(vatId, { startObservedAt: date() }),
			).rejects.toThrow(Errors.INTERNAL_SERVER);
			expect((await getOwnVat(vatId)).startObservedAt).toBeNull();
		});

		test("two first readings at once cannot save two units", async () => {
			await deleteReading(readingId);
			const results = await Promise.allSettled([
				createReading(
					vatId,
					{ measuredAt, mustWeight: 18 },
					MustWeightUnit.BABO,
				),
				createReading(
					vatId,
					{ measuredAt, mustWeight: 1085 },
					MustWeightUnit.DENSITY,
				),
			]);

			expect(results.map(({ status }) => status).sort()).toEqual([
				"fulfilled",
				"rejected",
			]);
			const { mustWeightUnit, readings } = await getOwnVat(vatId);
			expect(readings.map(({ mustWeight }) => mustWeight)).toEqual([
				mustWeightUnit === MustWeightUnit.BABO ? 18 : 1.085,
			]);
		});

		test("changes the details an advice uses, one at a time", async () => {
			await updateVatDetails(vatId, { volumeL: 1200 });
			await updateVatDetails(vatId, { temperatureControl: "COOLING" });
			expect(await getOwnVat(vatId)).toMatchObject({
				volumeL: 1200,
				temperatureControl: "COOLING",
				grapeHealth: null,
			});

			await updateVatDetails(vatId, { volumeL: null });
			await expect(updateVatDetails(vatId, { volumeL: 0 })).rejects.toThrow(
				Errors.INTERNAL_SERVER,
			);
			expect(await getOwnVat(vatId)).toMatchObject({
				volumeL: null,
				temperatureControl: "COOLING",
			});
		});

		test("edits and deletes an addition, leaving nothing of its old kind", async () => {
			await updateAddition(additionId, {
				kind: FermentationAdditionKind.AERATION,
				addedAt: measuredAt,
				dose: 30,
				organic: true,
			});
			expect((await getOwnVat(vatId)).additions).toEqual([
				{
					id: additionId,
					addedAt: measuredAt,
					kind: FermentationAdditionKind.AERATION,
					productName: null,
					dose: null,
					doseUnit: null,
					organic: null,
					adviceLevel: null,
				},
			]);

			await deleteAddition(additionId);
			expect((await getOwnVat(vatId)).additions).toEqual([]);
		});
	});
});
