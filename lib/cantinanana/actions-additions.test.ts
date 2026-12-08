import {
	FermentationAdditionKind,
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
import { createFermentation, createReading } from "./actions-fermentations";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));

const { BIODYNAMIC, ORGANIC } = FermentationStandard;
const HOUR_MS = 60 * 60 * 1000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

describe("[Integration] additions and the standard of the vat", () => {
	let prisma: PrismaClient;
	let vatId: string;

	const signInAs = (user: User) =>
		vi.mocked(getServerSession).mockResolvedValue({
			expires: new Date(Date.now() + 60_000).toISOString(),
			user: { ...user, locale: "en" },
		});
	const createUser = (email: string) =>
		prisma.user.create({ data: { email, isAuthorized: true } });
	const createVat = async () =>
		(
			await createFermentation({
				name: "Vat 1",
				color: WineColor.RED,
				harvestedAt: hoursAgo(96).toISOString().slice(0, 10),
				filledAt: hoursAgo(96),
				mustWeightUnit: MustWeightUnit.OECHSLE,
				mustWeight: 90,
				temperatureC: 24,
			})
		).id;
	const getVat = (id = vatId) =>
		prisma.fermentation.findUniqueOrThrow({
			where: { id },
			include: { additions: true },
		});

	const yeast = {
		kind: FermentationAdditionKind.YEAST,
		addedAt: hoursAgo(1),
		organic: true,
	};

	beforeEach(async () => {
		vi.stubEnv(
			"CANTINANANA_BETA_EMAILS",
			"owner@example.com, other@example.com",
		);
		vi.spyOn(console, "error").mockImplementation(() => {});
		prisma = getTestPrisma();
		await cleanDatabase();
		signInAs(await createUser("owner@example.com"));
		vatId = await createVat();
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	test("following an organic advice makes the vat organic, for good", async () => {
		await showOrganicOptions(vatId);
		await createAddition(vatId, yeast, "ORGANIC_YEAST");
		const id = (await getVat()).additions[0].id;
		expect(await getVat()).toMatchObject({
			standard: ORGANIC,
			additions: [{ adviceLevel: ORGANIC }],
		});

		await hideOrganicOptions(vatId);
		await updateAddition(id, {
			kind: FermentationAdditionKind.AERATION,
			addedAt: yeast.addedAt,
		});
		const edited = await getVat();
		expect(edited.standard).toBe(ORGANIC);
		expect(edited.optedInAt).not.toBeNull();

		await deleteAddition(id);
		expect(await getVat()).toMatchObject({ standard: ORGANIC, additions: [] });
	});

	test("refuses an organic advice the grower has not asked to see", async () => {
		await expect(createAddition(vatId, yeast, "ORGANIC_YEAST")).rejects.toThrow(
			Errors.INTERNAL_SERVER,
		);
		expect(await getVat()).toMatchObject({
			standard: BIODYNAMIC,
			additions: [],
		});
	});

	test("changes nothing when the addition is refused", async () => {
		await showOrganicOptions(vatId);
		for (const addition of [
			{ ...yeast, dose: -1 },
			// Not what the advice is about.
			{ ...yeast, kind: FermentationAdditionKind.SO2, organic: undefined },
		]) {
			await expect(
				createAddition(vatId, addition, "ORGANIC_YEAST"),
			).rejects.toThrow(Errors.INTERNAL_SERVER);
		}
		expect(await getVat()).toMatchObject({
			standard: BIODYNAMIC,
			additions: [],
		});
	});

	describe("yeast on a biodynamic vat", () => {
		const unchanged = { standard: BIODYNAMIC, additions: [] };

		// Within Demeter from an hour ago, for certified-organic yeast.
		const stopAt40 = async () => {
			await createReading(vatId, { measuredAt: hoursAgo(48), mustWeight: 20 });
			await createReading(vatId, { measuredAt: hoursAgo(24), mustWeight: 20 });
			await createReading(vatId, { measuredAt: hoursAgo(2), sugarGL: 40 });
		};

		test("is saved without a question only if organic, after a stop at 50 g/L or less", async () => {
			expect(await createAddition(vatId, yeast)).toBe("ASK_STANDARD");
			await stopAt40();
			for (const advised of [undefined, "RESTART_YEAST"] as const) {
				expect(
					await createAddition(vatId, { ...yeast, organic: false }, advised),
				).toBe("ASK_STANDARD");
			}
			expect(await getVat()).toMatchObject(unchanged);

			expect(await createAddition(vatId, yeast, "RESTART_YEAST")).toBe("SAVED");
			expect(await getVat()).toMatchObject({
				standard: BIODYNAMIC,
				additions: [{ adviceLevel: BIODYNAMIC, organic: true }],
			});
		});

		test.each([
			BIODYNAMIC,
			ORGANIC,
		])("makes the vat %s, as the grower answers", async (standard) => {
			expect(await createAddition(vatId, yeast, undefined, standard)).toBe(
				"SAVED",
			);
			expect(await getVat()).toMatchObject({
				standard,
				optedInAt: null,
				additions: [{ adviceLevel: null }],
			});
		});

		test("asks when an edit leaves the rule, and not again after that", async () => {
			await stopAt40();
			await createAddition(vatId, yeast, "RESTART_YEAST");
			const { id } = (await getVat()).additions[0];
			const notOrganic = { ...yeast, organic: false };

			expect(await updateAddition(id, { ...yeast, dose: 20 })).toBe("SAVED");
			expect(await updateAddition(id, notOrganic)).toBe("ASK_STANDARD");
			expect((await getVat()).additions).toMatchObject([{ organic: true }]);

			await updateAddition(id, notOrganic, BIODYNAMIC);
			expect(await updateAddition(id, { ...notOrganic, dose: 25 })).toBe(
				"SAVED",
			);
			expect(await getVat()).toMatchObject({
				standard: BIODYNAMIC,
				additions: [{ organic: false, dose: 25, adviceLevel: null }],
			});

			// Back within the rule, then out of it again.
			await updateAddition(id, yeast);
			await updateAddition(id, notOrganic, ORGANIC);
			expect((await getVat()).standard).toBe(ORGANIC);
		});
	});
});
