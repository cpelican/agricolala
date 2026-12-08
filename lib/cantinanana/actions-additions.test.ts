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
import { createFermentation } from "./actions-fermentations";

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
		const { id } = await createAddition(vatId, yeast, "ORGANIC_YEAST");
		expect(await getVat()).toMatchObject({
			standard: ORGANIC,
			additions: [{ id, adviceLevel: ORGANIC }],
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

	test("any yeast makes the vat organic, for good, without the opt-in", async () => {
		await createAddition(vatId, { ...yeast, organic: false });
		expect(await getVat()).toMatchObject({
			standard: ORGANIC,
			optedInAt: null,
			additions: [{ adviceLevel: null }],
		});
		await deleteAddition((await getVat()).additions[0].id);
		expect((await getVat()).standard).toBe(ORGANIC);
	});

	test("an addition edited into yeast makes the vat organic too", async () => {
		const hulls = { ...yeast, kind: FermentationAdditionKind.YEAST_HULLS };
		const { id } = await createAddition(vatId, hulls);
		expect((await getVat()).standard).toBe(BIODYNAMIC);
		await updateAddition(id, yeast);
		expect((await getVat()).standard).toBe(ORGANIC);
	});
});
