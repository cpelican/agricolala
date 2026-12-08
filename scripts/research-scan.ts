// Queries OpenAlex for recent papers in English, Chinese, French, Italian and Spanish,
// then writes research/findings.json for the triage step.
//   npm run research:scan -- [--since-days 120] [--per-page 2] [--languages en,fr] [--topics copper]
import { openAlexApiKey, openAlexEmail } from "./research/openalex";
import { parseScanArgs, runScan } from "./research/scan";

async function main() {
	const options = parseScanArgs(process.argv.slice(2));
	await runScan({
		...options,
		apiKey: openAlexApiKey(),
		email: openAlexEmail(),
	});
}

main().catch((error: unknown) => {
	console.error("❌ Research scan failed:", error);
	process.exitCode = 1;
});
