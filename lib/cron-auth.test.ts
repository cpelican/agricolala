import { afterEach, describe, expect, test, vi } from "vitest";
import { isCronRequestAuthorized } from "./cron-auth";

vi.mock("server-only", () => ({}));

describe("isCronRequestAuthorized", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	test("accepts only the configured secret", () => {
		vi.stubEnv("CRON_SECRET", "secret");

		expect(isCronRequestAuthorized("Bearer secret")).toBe(true);
		expect(isCronRequestAuthorized("Bearer wrong")).toBe(false);
		expect(isCronRequestAuthorized("secret")).toBe(false);
		expect(isCronRequestAuthorized(null)).toBe(false);
	});

	test.each([
		undefined,
		"",
	])("rejects everyone when the secret is %j", (secret) => {
		vi.stubEnv("CRON_SECRET", secret);

		expect(isCronRequestAuthorized("Bearer undefined")).toBe(false);
		expect(isCronRequestAuthorized("Bearer ")).toBe(false);
		expect(isCronRequestAuthorized("Bearer")).toBe(false);
		expect(isCronRequestAuthorized(null)).toBe(false);
	});
});
