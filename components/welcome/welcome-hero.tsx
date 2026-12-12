import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/locale";
import {
	EXAMPLE_COPPER,
	EXAMPLE_COPPER_PERCENT,
	formatNumber,
} from "./example-data";
import {
	DISPLAY_TITLE,
	PRIMARY_BUTTON,
	PRIMARY_BUTTON_ARROW,
} from "./section-styles";
import type { WelcomeDictionary } from "./types";
import styles from "@/components/site/site.module.css";

const CARD_META = "text-xs text-muted-foreground";

export function WelcomeHero({
	locale,
	t,
}: {
	locale: Locale;
	t: WelcomeDictionary;
}) {
	const copperUsed = `${formatNumber(locale, EXAMPLE_COPPER.usedKgPerHa)} kg/ha`;
	const limitUsed = t.usage.limitUsed.replace(
		"{percent}",
		String(EXAMPLE_COPPER_PERCENT),
	);

	return (
		<section aria-labelledby="hero-title" className={styles.hero}>
			<div className={styles.backdrop} aria-hidden="true" />
			<div className={styles.stage}>
				<div className={styles.intro}>
					<h1
						id="hero-title"
						className={`${styles.title} ${DISPLAY_TITLE} mt-2 text-[36px] min-[900px]:mt-0 min-[900px]:text-[clamp(40px,4.6vw,60px)]`}
					>
						{t.hero.title}
					</h1>
					<div
						className={`${styles.body} flex flex-col gap-4 min-[900px]:gap-5`}
					>
						<p className="m-0 text-base text-neutral-700 min-[900px]:text-lg min-[900px]:leading-7">
							{t.hero.lead}
						</p>
						<div className="flex flex-col items-start gap-3 pt-1">
							<Link href="/auth/signin" className={PRIMARY_BUTTON}>
								{t.hero.cta}
								<ArrowRight
									aria-hidden="true"
									className={PRIMARY_BUTTON_ARROW}
								/>
							</Link>
							<p className="m-0 text-[13px] leading-5 text-neutral-600">
								{t.hero.note}
							</p>
						</div>
					</div>
				</div>

				{/* Illustration of the app: everything it says is also said in the page text. */}
				<div className={styles.art} aria-hidden="true">
					<div className={styles.leafBox}>
						<div className={styles.leafWash} />
						<div className={styles.leaf}>
							<Image
								src="/welcome/vine-leaf.webp"
								alt=""
								fill
								loading="eager"
								fetchPriority="high"
								sizes="(min-width: 900px) 600px, 270px"
								className="object-contain"
							/>
							<span className={`${styles.tape} ${styles.tapeTop}`} />
							<span className={`${styles.tape} ${styles.tapeBottom}`} />
						</div>
					</div>

					<div
						className={`${styles.card} flex flex-col gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 shadow-md min-[900px]:gap-2 min-[900px]:px-4 min-[900px]:py-3.5`}
					>
						<div className="flex items-center gap-1.5 min-[900px]:gap-2">
							<span className="size-2 rounded-full bg-[hsl(173_58%_39%)] min-[900px]:size-2.5" />
							<span className="text-[13px] leading-[18px] font-semibold min-[900px]:text-sm">
								{t.illustration.copper}
							</span>
							<span className="ml-auto text-xs font-semibold tabular-nums min-[900px]:hidden">
								{copperUsed}
							</span>
							<span
								className={`hidden ml-auto min-[900px]:inline ${CARD_META}`}
							>
								{t.illustration.usedThisYear}
							</span>
						</div>
						<div className="hidden items-baseline gap-1.5 min-[900px]:flex">
							<span className="text-xl leading-7 font-bold tabular-nums">
								{copperUsed}
							</span>
							<span className={CARD_META}>
								{t.illustration.activeSubstance}
							</span>
						</div>
						<div className="h-1.5 overflow-hidden rounded-full bg-neutral-200 min-[900px]:h-2">
							<div
								className="h-full rounded-full bg-[hsl(173_58%_39%)]"
								style={{ width: `${EXAMPLE_COPPER_PERCENT}%` }}
							/>
						</div>
						<div className="flex justify-between gap-2 text-xs">
							<span className="font-medium text-[hsl(173_58%_26%)]">
								{limitUsed}
							</span>
							<span className="hidden text-muted-foreground min-[900px]:inline">
								{t.usage.limitMax.replace(
									"{max}",
									formatNumber(locale, EXAMPLE_COPPER.limitKgPerHa),
								)}
							</span>
						</div>
					</div>
				</div>
			</div>
			<div className={styles.bleed} aria-hidden="true">
				<div className={styles.bleedWash} />
				<div className={styles.bleedEdge} />
			</div>
		</section>
	);
}
