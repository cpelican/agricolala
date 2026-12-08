/**
 * Runs the app for an agent to try a feature: test database, test data and a signed-in
 * user, on ports of this checkout's own, so that parallel sessions do not clash.
 * See .agents/skills/try-feature/SKILL.md.
 *
 * Usage: npm run agent:app -- up | run <demo file> [playwright options] | down
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, openSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { getE2eDbSetup } from "../e2e/support/e2e-env";

const LOG_PATH = ".next/agent-app.log";
const offset =
	createHash("sha256").update(process.cwd()).digest().readUInt16BE() % 2_000;
const appPort = 20_000 + offset;
const dbPort = 22_000 + offset;
const appUrl = `http://127.0.0.1:${appPort}`;
const container = `agricolala-agent-${dbPort}`;

process.env.PLAYWRIGHT_BASE_URL = appUrl;
// `npm run dev` first frees this port, which by default may be another session's.
process.env.PORT = String(appPort);
const usesDocker = getE2eDbSetup() === "docker";
if (usesDocker) {
	process.env.E2E_DATABASE_URL = `postgresql://agraria:agraria@127.0.0.1:${dbPort}/agraria_e2e?schema=public`;
}

const run = (command: string, args: string[]) =>
	execFileSync(command, args, { stdio: "inherit" });

const succeeds = (command: string, args: string[]) =>
	spawnSync(command, args, { stdio: "ignore" }).status === 0;

async function waitFor(
	what: string,
	isReady: () => boolean | Promise<boolean>,
) {
	const deadline = Date.now() + 120_000;
	while (!(await isReady())) {
		if (Date.now() > deadline) {
			throw new Error(`${what} did not start.`);
		}
		await sleep(500);
	}
}

const isAppUp = () =>
	fetch(`${appUrl}/api/health`).then(
		({ ok }) => ok,
		() => false,
	);

async function startDatabase() {
	if (!succeeds("docker", ["container", "inspect", container])) {
		run("docker", [
			...["run", "--detach", "--rm", "--name", container],
			...["--publish", `127.0.0.1:${dbPort}:5432`],
			...["--tmpfs", "/var/lib/postgresql/data"],
			...["--env", "POSTGRES_USER=agraria"],
			...["--env", "POSTGRES_PASSWORD=agraria"],
			...["--env", "POSTGRES_DB=agraria_e2e"],
			"postgres:15-alpine",
		]);
	}
	// Over TCP: while it initializes, Postgres only answers on its socket.
	await waitFor("The database", () =>
		succeeds("docker", [
			...["exec", container, "pg_isready", "--host", "127.0.0.1"],
			...["--username", "agraria", "--dbname", "agraria_e2e"],
		]),
	);
}

async function startApp() {
	if (await isAppUp()) {
		return;
	}
	// Playwright's own server settings. Imported late, as they read the variables above.
	const { default: config } = await import("../playwright.config");
	const [server] = [config.webServer ?? []].flat();
	if (!server?.command) {
		throw new Error("playwright.config.ts has no webServer command.");
	}
	mkdirSync(".next", { recursive: true });
	const log = openSync(LOG_PATH, "w");
	spawn(server.command, {
		shell: true,
		detached: true,
		stdio: ["ignore", log, log],
		env: { ...process.env, ...server.env },
	}).unref();
	await waitFor(`The app (see ${LOG_PATH})`, isAppUp);
}

async function up() {
	if (usesDocker) {
		await startDatabase();
	}
	run("npx", ["prisma", "generate"]);
	await startApp();
	// Migrates, seeds and signs in.
	run("npx", ["playwright", "test", "--project=setup"]);
	console.log(
		`App: ${appUrl}/en\nSigned-in state: e2e/.auth/user.json\nLog: ${LOG_PATH}`,
	);
}

async function runDemo(args: string[]) {
	if (!(await isAppUp())) {
		await up();
	}
	run("npx", ["playwright", "test", "--project=demo", ...args]);
}

function down() {
	run("scripts/kill-dev-lock.sh", []);
	if (usesDocker) {
		succeeds("docker", ["rm", "--force", container]);
	}
}

async function main([command, ...args]: string[]) {
	if (command === "up") {
		await up();
	} else if (command === "run" && args.length > 0) {
		await runDemo(args);
	} else if (command === "down") {
		down();
	} else {
		throw new Error("Usage: npm run agent:app -- up | run <demo file> | down");
	}
}

main(process.argv.slice(2)).catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
});
