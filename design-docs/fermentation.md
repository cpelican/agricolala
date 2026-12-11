# Design doc — Issue #99: running the fermentation from agricolala

## Relevant files

Files the feature reads from, extends or copies patterns from.

| Area | File | Why it matters |
| --- | --- | --- |
| Data model | [prisma/schema.prisma](../prisma/schema.prisma) | New `Fermentation`, `FermentationReading`, `FermentationAddition` models; reads `Parcel`, `Treatment`, `Disease`, `WeatherHistory`, `WeatherHistoryTask` |
| Seed | [prisma/seed.ts](../prisma/seed.ts) | Disease names (Oidium, Peronospora) and substances (Copper, Sulfur) the season summary groups by |
| Server actions | [lib/actions.ts](../lib/actions.ts), [lib/actions-phenology.ts](../lib/actions-phenology.ts) | Pattern for auth + Zod + `revalidatePath`; the fermentation actions go in `lib/cantina/` (PR #113) |
| Validation | [lib/actions-schemas.ts](../lib/actions-schemas.ts) | New schemas for a fermentation, a reading and an addition |
| Data access | [lib/data-fetcher.ts](../lib/data-fetcher.ts) | `getTreatmentsForYear`, `getObservationsForYear`, `getParcels`; DB access stays in data-fetcher, actions and cron modules (#97) |
| Weather history | [lib/weather-history.ts](../lib/weather-history.ts), [lib/cron-fetch-weather-history.ts](../lib/cron-fetch-weather-history.ts) | Daily rain and temperature kept per location from 1 March (`getWeatherSeasonStart`): the source of the season's rain summary |
| Open-Meteo | [lib/open-meteo-client.ts](../lib/open-meteo-client.ts), [lib/open-meteo-schema.ts](../lib/open-meteo-schema.ts) | Daily variables fetched; add `et0_fao_evapotranspiration` for the water balance |
| Rain helpers | [lib/coverage-helpers.ts](../lib/coverage-helpers.ts) | Existing sums of `cumulativePrecipitation` |
| Disease risk | [lib/disease-stage-sensitivity.ts](../lib/disease-stage-sensitivity.ts), [components/phenology/disease-risk-section.tsx](../components/phenology/disease-risk-section.tsx) | Disease labels and risk-level colours to reuse in the season summary |
| Phenology | [lib/phenology.ts](../lib/phenology.ts), [lib/phenology-observations.ts](../lib/phenology-observations.ts) | `FLOWERING` observations: harvest is estimated about 100 days later, for the pied de cuve reminder (D14) |
| Substances | [lib/substance-helpers.ts](../lib/substance-helpers.ts), [lib/product-dose-to-grams.ts](../lib/product-dose-to-grams.ts) | Last copper and sulfur applications before harvest |
| Navigation (agricolala side) | [lib/app-shell.ts](../lib/app-shell.ts), [components/layout/bottom-navigation.tsx](../components/layout/bottom-navigation.tsx), [components/layout/sidebar-navigation.tsx](../components/layout/sidebar-navigation.tsx) | A link to the Cantina section from the vineyard: the section menu in the [Cantina v1 design](https://claude.ai/artifact/YV444cNjYQzUj3fcFFvjpu) |
| Routes | [app/[lang]/(app)/treatments/page.tsx](../app/%5Blang%5D/%28app%29/treatments/page.tsx), [app/[lang]/(app)/parcels/[parcelId]/page.tsx](../app/%5Blang%5D/%28app%29/parcels/%5BparcelId%5D/page.tsx) | List and detail page patterns for `/cantina/fermentations` and `/cantina/fermentations/[id]` |
| Charts | [components/ui/chart-wrapper.tsx](../components/ui/chart-wrapper.tsx) (Chart.js) | The fermentation curve |
| Dialogs | [components/phenology/update-stage-dialog.tsx](../components/phenology/update-stage-dialog.tsx), [components/treatments/add-treatment-dialog-form.tsx](../components/treatments/add-treatment-dialog-form.tsx) | Modal + form patterns for "Add reading" / "Add addition" |
| Translations | [locales/en.json](../locales/en.json), [locales/it.json](../locales/it.json), [lib/i18n](../lib/i18n) | New keys under `cantina.*` |
| Tests | [e2e/TESTING.md](../e2e/TESTING.md), [e2e/phenology-stage.spec.ts](../e2e/phenology-stage.spec.ts), [lib/phenology.test.ts](../lib/phenology.test.ts) | E2e and unit test patterns |
| Related docs | [design-docs/keep-weather-records.md](keep-weather-records.md), [design-docs/phenological-stage.md](phenological-stage.md), [design-docs/shared-parcels.md](shared-parcels.md), [design-docs/coverage_widget.md](coverage_widget.md) | Weather history, stages, parcel access rule, copper/sulfur science |

## Glossary

| Term | Meaning |
| --- | --- |
| Must (mosto, moût) | Crushed grape juice, with or without skins, before and during fermentation. |
| Alcoholic fermentation | Yeasts turn the must's sugar into ethanol and CO₂. Usually one to two weeks. |
| Must weight | How much sugar the must holds, read on a hydrometer. The same must can be read in several units: °Babo, °Brix, °Oechsle or density. The grower picks theirs (D1). |
| Babo (°Babo, °KMW, Klosterneuburger Mostwaage) | Must-weight unit used in Italy and Austria. 1 °Babo ≈ 10 g of grape sugar per kg of must. Read with a hydrometer (mostimetro) calibrated at 15 °C or 17.5 °C. |
| Brix (°Brix) | Must-weight unit: about 10 g of sugar per kg of must, counting all dissolved matter as sugar. Read with a hydrometer; a refractometer is only right before fermentation starts. |
| Density / specific gravity | Mass of the must compared with water (1.090 at the start, ≈ 0.990–0.995 for a dry wine). Measured directly with a density hydrometer (densimetro, densimètre) floated in the must, not calculated from Brix or Babo. Often written without the decimal point (1090). Falls as sugar turns into alcohol. |
| Oechsle (°Oe) | Must-weight unit used in Switzerland and Germany: (density − 1) × 1000, so 1.090 is 90 °Oe. One of the units a grower can pick, and the step used to convert between the others. |
| Fermentation curve | Must weight (in the unit the winemaker chose) and temperature plotted against time. |
| Lag phase | Hours to days before the must weight starts dropping. |
| Filling (messa in vasca, mise en cuve) | When the must goes into the vat: day 0 of the curve. The fermentation usually starts later. |
| Observed start | When the winemaker sees the fermentation start (foam, bubbles, warmth, a rising cap) and records it. |
| Sluggish fermentation (fermentazione stentata, fermentation languissante) | The drop slows down well before the must is dry. |
| Stuck fermentation (arresto fermentativo, arrêt de fermentation) | The drop stops with sugar still left. |
| Spontaneous fermentation | Uses the yeasts naturally on the grapes and in the cellar (indigenous yeasts). |
| Inoculated fermentation | Selected dry yeast is added (inoculo, levurage). |
| Pied de cuve | A starter made by the winery itself: a small share of the grapes is picked a few days early and left to ferment spontaneously, then used to start the main vats. Still indigenous yeasts. |
| Biodynamic wine (Demeter) | Wine certified under the Demeter standard: indigenous yeasts by default, a short positive list of cellar inputs. Stricter than EU organic. |
| Advice level | How far an advice departs from biodynamic practice: biodynamic → organic (see "Spontaneous first: the advice ladder"). |
| Yeast hulls (scorze di lievito, écorces de levure) | Yeast cell walls. They soak up toxic fatty acids and pesticide residues and help a slowing fermentation. EU limit 40 g/hL. |
| YAN (azoto prontamente assimilabile, azote assimilable) | Nitrogen yeasts can use. Too little leads to sluggish fermentations and H₂S. |
| H₂S | Hydrogen sulfide, a rotten-egg smell. Elemental sulfur left on the grapes can turn into H₂S during fermentation. |
| SO₂ (solforosa, anidride solforosa, soufre) | Sulfur dioxide, added as gas, solution or potassium metabisulfite. Antioxidant and antimicrobial. Measured as **free** SO₂ (active part) and **total** SO₂ (free + bound); legal limits are on total. |
| Molecular SO₂ | The small, truly active share of free SO₂. It depends on pH: molecular = free / (1 + 10^(pH − 1.81)). |
| Inert gas (argon, nitrogen, CO₂) | Gas used to keep air away from must or wine in tanks, pipes and headspace. |
| Lot / vat (vasca, cuve) | One container of must followed as one fermentation. |

## Context

Let a grower follow their fermentation in the same app as their vineyard. Source: [cpelican/agricolala#99](https://github.com/cpelican/agricolala/issues/99) — "We would like to be able to conduct the fermentation from agricolala." (open, no comments).

What the issue asks for (translated from the Italian parts):

- Record the must's **Babo** over time.
- Record the must's **pH**.
- Record the must's **temperature** over time.
- Record **how much yeast was added, and when**.
- In the fermentation curve, see **whether the trend is normal**, depending on whether the fermentation is **spontaneous or inoculated**, e.g. tell the grower when it is a good time to add **yeast hulls**.
- See a **summary of this season's rain and diseases** (assume all parcels go into the same must) to infer **fermentation risks**.
- First look for documentation in **English, Italian and French**, then write a **rollout plan**.

Added after the issue (product owner, 25 Oct 2026):

- The feature's purpose is to **help the grower as much as possible to ferment spontaneously, or at least biodynamically**.
- Only when a fermentation becomes **too problematic** does the app move on to advice that is **not biodynamic**.

Review of this doc (product owner, 4 Nov and 7 Dec 2026):

- Growers outside Italy use other units, so the grower **chooses the unit** they read: Babo, Brix, Oechsle or density.
- Keep the first version **as simple as possible**: no export, dry wines only, no malolactic fermentation.
- Ask only for what winemakers can **measure themselves**: no YAN.
- Two rules to choose from and two advice levels, **biodynamic and organic**: no "certifier approval" level, no conventional. Yeast nutrients other than hulls are not mentioned in the app.
- "Slowing" is decided by the daily drop, not by the normal band. Organic options are offered as soon as a vat is "Not started".
- Readings and additions can be edited and deleted.
- The pied de cuve reminder follows the **harvest**, estimated at about 100 days after flowering.
- Winemakers add a vat when they come back from harvest, when the fermentation has usually **not started yet** (8 Dec 2026). The vat's card shows that it still has to start, and they record the start directly from the card, without a modal.

## Status

As of 8 Dec 2026. PR 1, PR 2 and recording the start from the card are merged; PR 3, the advice, is in review. The first version is scoped down to **plotting the fermentation against a "normal" curve and advising when to add substances** (product owner, 30 Oct 2026); everything else is "Later".

| Phase | PR | State |
| --- | --- | --- |
| v1 · PR 1 — models, lot creation, readings and additions, list and lot pages | [#124](https://github.com/cpelican/agricolala/pull/124) | Merged |
| v1 · PR 2 — curve with the "normal fermentation" band and status chip | [#126](https://github.com/cpelican/agricolala/pull/126) | Merged |
| v1 · Start from the card — vats added on harvest day, waiting to start, start recorded with one tap | [#127](https://github.com/cpelican/agricolala/pull/127) | Merged |
| v1 · PR 3 — advice on when to add substances (advice ladder, SO₂ timing, pied de cuve reminder) | [#130](https://github.com/cpelican/agricolala/pull/130) | In review |
| Later — season summary, botrytis in the catalogue, SO₂ analyses, water balance | — | Not planned yet |

## Current state

The app stops at the vineyard. Nothing about the cellar exists, but most of what the season summary needs is already stored.

| Area | Where | What it does today | Gap for #99 |
| --- | --- | --- | --- |
| Data model | `prisma/schema.prisma` | Parcels, treatments, products, diseases, stages, weather | No lot, reading or addition (added by PR 1) |
| Rain | `WeatherHistory.cumulativePrecipitation`, daily per `WeatherHistoryTask`, from 1 March (`lib/weather-history.ts`) | Feeds the phenology estimate and coverage | Never summed over the season |
| Diseases | `Treatment.diseaseIds`, `Disease` (Oidium, Peronospora) | Each treatment says which disease it targets | No "diseases this season" view. Botrytis and sour rot, the diseases that matter most for fermentation, are not in the catalogue yet (D15 adds them) |
| Copper / sulfur | `ProductApplication` → `SubstanceDose` | Totals per year, coverage after rain | No "days between last sulfur and harvest" |
| Harvest | — | Not recorded. The `FLOWERING` stage is, when the grower observes it | Estimated at about 100 days after flowering for the pied de cuve reminder (D14); the real date is asked when the vat is created (Q5) |
| Navigation | `navigation` in `lib/app-shell.ts` | Home, Parcels, Treatments, Profile | No link to the Cantina section |

## Research

Findings from English, Italian and French sources. Numbers are given with their source; the app uses them as guidance, never as rules.

### Measuring sugar: units and the end of fermentation

- 1 °Babo ≈ 10 g of grape sugar per kg of must; Babo hydrometers are calibrated at 15 °C or 17.5 °C and the reading must be corrected at other temperatures. Potential alcohol ≈ Babo × 0.65 (around 15 °Babo), × 0.68 (around 20), × 0.70 (around 24) (Pisciotta 2018, Rivista di Agraria).
- **White vs red: the sugar → alcohol factor differs.** The EU factor is 16.83 g of sugar per litre for 1 % vol of alcohol, and yeast strains range from 16.5 to 17.2 g/L. Warmer fermentation, mixing juice with skins and open vats lose more alcohol to evaporation (Theron 2020, Wineland). Cellar practice in France uses about 17 g/L for whites and rosés and 18 g/L for reds (winemakers' forum, not a technical reference); some put reds fermented warm with pump-overs at 19–20 g/L (forum). **Implication:** the potential alcohol shown from the first reading uses 17 g/L for white and rosé lots and 18 g/L for red lots (reading converted to Babo; g/L of sugar ≈ Babo × 10 × must density), shown as an estimate.
- Refractometers are only valid on must: once alcohol is above about 1 % they read too high. Hydrometers are the tool to follow the fermentation (same source).
- Conversions, all through density: °Oe = (density − 1) × 1000; °Oe = °KMW × (4.54 + 0.022 × °KMW) (German Wikipedia, Klosterneuburger Mostwaage); density = 1 + °Brix / (258.6 − 227.1 × °Brix / 258.2) (Brewer's Friend, search summary).
- At the end, alcohol makes the liquid lighter than water: the BNIC follow-up sheet runs from density 1.095 down to 0.990. On a Babo, Brix or Oechsle hydrometer this means readings at or below 0.
- **Implication:** the app keeps each reading in the grower's own unit, negative values included, and converts it to density for the checks. Below 0 the Babo and Brix formulas are extrapolations; tune on real readings. The thresholds used in this doc, in each unit:

| Density | °Oechsle | °Babo | °Brix | Meaning |
| --- | --- | --- | --- | --- |
| 1.010 | 10 | 2.2 | 2.6 | "Slowing" is only checked above this |
| 1.000 | 0 | 0 | 0 | A plateau above this is a stuck fermentation; at or below, it is probably finished |
| 0.995 | −5 | −1.1 | −1.3 | Where the normal band ends (dry wine) |

### How to follow a fermentation

- Measure density (or the grower's own unit) at least once a day, ideally twice, until a plateau (at least two identical readings in a row); then confirm the end with a sugar analysis (< 2 g/L). Write down every input added (BNIC 2024, *Suivi de la fermentation alcoolique*).
- **Implication:** the reading form takes value + temperature together; the curve shows both; "plateau" = two identical readings (made precise in "Curve checks").

### What a normal fermentation looks like

- Sources agree that cool white fermentations run longer than warm red ones.
- Whites at 12–16 °C: 3–6 weeks; reds at 18–24 °C: 7–14 days (Winegrowers Supplies, opened). Whites at 18–20 °C: usually 10–14 days, up to a month for a very dry white (iDealwine, search summary). Reds 10–14 days at ≤ 29 °C, whites about 21 days at 18–20 °C (Pradorey, search summary).
- Shape: a lag phase, a fast drop, then a slow tail to the plateau; the CRAAQ guide places the activity peak around density 1.060 (search summary).
- Start: an inoculated must should start quickly with ~1–2 × 10⁶ yeast cells/mL (OIV 631-2020); spontaneous fermentations are led by non-*Saccharomyces* yeasts for the first ~5 days and start more slowly (Italian sources above), but none of these gives a number for the delay.
- **Measured spontaneous curves:** López et al. 2000 plot eight small-scale spontaneous fermentations of Viura white juice (four conditions, with and without yeast hulls). Read off their figure 1, so approximate: at 18 °C the normal ones started dropping after about 2–4 days and levelled off after 12 (1998) to 19 days (1996); at 30 °C the drop started after 1–2 days but the fermentation got stuck. The 1997 one dropped slowly from the first days and still had 48.8 g/L of sugar after 42 days. The juice was heavily clarified and had 6 g/hL of SO₂. The °Brix were read with a refractometer, so their values can't be compared with a hydrometer's.
- **Reference shape (AWRI, Fermentation calculator):** a chart of an "optimal fermentation" next to a delayed, a slow and a stuck one. It starts slowly, drops steeply, then flattens: from 13 °Baumé to 0 in about 250 hours. AWRI gives 7–14 days as optimal and about 1 °Baumé a day as the usual target. It is a guide drawing, not a fit on measured data.
- **Cool whites can pause and still finish (Parpinello et al. 2020):** small-scale Chardonnay fermentations (3 L flasks in 2014) with added yeast. Read off their figure 2a, so approximate: at 10 °C, with *S. cerevisiae* and no added nitrogen, the CO₂ loss hardly moved from day 16 (59.5 g/L) to day 20 (59.8 g/L), then rose again to about 71 g/L, and the wine finished at 1.9 g/L of sugar. The authors call a fermentation complete only after four days in a row without weight change. **Limits:** they do not comment on the pause; it shows in one condition (mean of two flasks), at 10 °C, below our 12–18 °C range for whites. It supports waiting longer, not the exact number of days.
- **Added yeast vs spontaneous, same must (UC Davis, Problem Fermentations):** a Grenache must at 26 °Brix and 20 °C was dry on day 14 with a commercial yeast; left to ferment spontaneously it also went dry, but took about a week more. Sugar falls in two roughly straight phases with added yeast, and three in the spontaneous one.
- **Late spontaneous starts (UC Davis):** depending on how many *Saccharomyces* are present, spontaneous fermentations may take 7 to 10 days or longer to start, especially after SO₂, and can still finish well.
- **Implication:** the "normal" band uses AWRI's shape, stretched to the durations above, with a week more for spontaneous lots. Shape and durations are sourced; combining them is our proposal. It is labelled experimental and tuned on the first vintage's real curves.

### Temperature and pH

- Reds: yeasts struggle above 32 °C. Whites: activity drops below 15 °C (AWRI 2013).
- Typical ranges: whites 12–18 °C, reds 20–28 °C (Vinetur 2023). No source found for rosés; the design uses 14–20 °C as a proposal. French extension advice: no more than 24–25 °C at the peak to keep aromas (Réussir Vigne).
- Some yeasts cannot ferment at pH 3.0 or below, especially with sulfites (AWRI 2013). A pH above 3.2–3.3 is preferable (Vinetur 2023).
- **Implication:** the lot stores its colour (white, rosé, red) to pick the range; pH is optional and checked against 3.0.

### Spontaneous vs inoculated

- In spontaneous fermentations non-*Saccharomyces* yeasts lead the first ~5 days before *S. cerevisiae* takes over; indigenous strains vary a lot, can slow down and give off-flavours (Capece et al., AIVV; PMC7709452).
- Selected yeast gives better kinetics and less volatile acidity than spontaneous fermentation; spontaneous fermentations risk an early stop with residual sugar (agrireseau / OIV documents).
- Inoculated dry yeast is rehydrated in water at 35–38 °C for 20–30 min, then acclimatised with must; inoculating late lets the indigenous flora settle first (same Italian sources).
- **Implication:** the lot stores the mode (spontaneous by default); a spontaneous lot gets a longer "not started yet" window before any warning. López et al. 2000 saw starts up to about 4 days at 18 °C, UC Davis mentions 7–10 days or more; the window itself is a proposal to validate (see open questions).

### Nutrients, yeast hulls and when to add them

- YAN target: 120–220 mg/L for a 21 °Brix must, higher for richer musts; add nutrients early and at **1/3 of the fermentation**. Once a problem is visible it is often too late, because ethanol blocks nitrogen uptake (Osborne 2018, Oregon State University). French figure: 150 mg/L for a 12–12.5 % potential must (BNIC / Sicavac).
- The second nutrient addition is made around 1/3 sugar depletion, end of the growth phase (Lallemand, Fermaid K).
- Yeast hulls soak up medium-chain fatty acids (octanoic, decanoic) that build up and block yeast membranes; they are added from mid-fermentation or at 1/3 to prevent irregular kinetics, at 20–40 g/hL, EU maximum 40 g/hL (Lallemand / AEB / Enartis data sheets). They are also a restart step for stuck fermentations (AWRI 2013; Osborne 2018).
- **Spontaneous fermentation specifically:** López, Santamaría, Epifanio, Garijo, Gutiérrez 2000 (read in full) tested yeast hulls on spontaneous fermentations of free-run Viura white juice in La Rioja, over three vintages, each in triplicate against a control:
  - **Dose and timing:** 20 g/hL, added once during the growth phase, when the reading had dropped by 3–4 °Brix. On their curves that is about 20–30 % of the total drop, so slightly before the ⅓ mark.
  - **Result:** more yeast, less residual sugar and less volatile acidity in every case. The gain is large when the fermentation is in trouble and small when it is healthy:

    | Vintage, temperature | Residual sugar, control → hulls (g/L) | Volatile acidity, control → hulls (g/L) |
    | --- | --- | --- |
    | 1996, 18 °C (normal) | 2.39 → 2.23 | 0.62 → 0.60 |
    | 1996, 30 °C (stuck) | 22.8 → 16.8 | 0.69 → 0.61 |
    | 1997, 18 °C (stuck) | 48.8 → 9.90 | 3.88 → 2.33 |
    | 1998, 18 °C (normal) | 2.20 → 2.13 | 0.55 → 0.46 |

  - **Why it works:** hulls change which wild yeasts take over. In 1997 non-*Saccharomyces* yeasts fell from 80 % to 10 % of the yeasts sampled, and the main *S. cerevisiae* strain rose from 10 % to 50 %. Soaking up toxic fatty acids does not explain every result: at 30 °C those acids went up with hulls.
  - **Limits:** hulls help but do not rescue everything (both stuck fermentations kept more than 2 g/L of sugar). One white variety, vats of 5 to 250 L, heavily clarified juice with 6 g/hL of SO₂; nothing on reds.
- **Implication — the yeast-hulls hint:** once a third of the starting sugar is gone, the app says "good moment for yeast hulls" if none were recorded, and earlier when the curve slows down. The hint is the same for every fermentation mode.

### Aeration: when to give the yeasts oxygen

- Yeasts need a little oxygen to make the sterols and fatty acids that help them survive alcohol (UC Davis, Problem Fermentations).
- **When and how much:** 5–10 mg/L of oxygen, at the end of the yeasts' growth phase, "after the reduction of the sugar concentration of the must by around 50 g/L" (OIV, International Code of Oenological Practices, II.2.1.1 Oxygenation).
- A lab study of wine yeast agrees on the timing: 5 mg/L of oxygen raised the fermentation rate per cell more when given just after growth ended than during it. It also cites earlier work finding that oxygen against a sluggish fermentation only works at the end of the growth phase (Rosenfeld et al. 2003).
- **Implication:** the aeration hint appears once about 50 g/L of sugar is gone. For a must at 200 g/L that is a quarter of the fermentation, a little before the yeast-hulls hint at a third. Growers can't measure dissolved oxygen, so the app suggests the action (an aerated pump-over, for example), not a dose.

### Pied de cuve: making spontaneous fermentation safer

- A pied de cuve is a starter made from the estate's own grapes: a small share (often 5–10 % of the volume) is picked a few days to a week before the main harvest and left to ferment spontaneously; the active must then starts the main vats (Wine with Seth wiki, search summary; Unipa FitForThem research pages).
- In a 2020 study, pieds de cuve were **as effective as active dry yeast** for fermentation kinetics and wine chemistry, even though *S. cerevisiae* was scarce at the start, and **secured the fermentation better than plain spontaneous fermentation**. Strain diversity at mid-fermentation depended on the pied de cuve (Börlin et al. 2020, *OENO One* 54(3):435–442, abstract).
- A variant adds wine at 1.5 % or 3 % ethanol to the starter to favour *S. cerevisiae* ("fortified pied de cuve", Unipa research, search summary).
- **When is harvest?** About 100 days after flowering (product owner). French sources agree on 90–100 days after mid-flowering depending on variety and climate (IFV method sheet, search summary); the French ministry of ecology gives an average gap of 86 days for 2015–2025, down from 95 in 1951–1961 (search summary).
- **Implication:** the most useful biodynamic advice comes *before* the fermentation: a reminder to prepare a pied de cuve, two weeks before the harvest date estimated from flowering (D14).

### Biodynamic and organic rules: what each level allows

Read in full: the Demeter standard's wine chapter (International Demeter Biodynamic Standard for 2026, as of September 2025, §7.12; first read in the 2022 version, the rules used here are unchanged) and Ceres' summary of the EU organic rules (Reg. 2018/848, 2021/1165 Annex V Part D, v. 4 May 2022).

| Practice / input | Demeter (biodynamic) | EU organic |
| --- | --- | --- |
| Indigenous yeasts, pied de cuve | Yes: the default | Yes |
| Heating and cooling to steer fermentation; red mash heated up to 35 °C | Yes | Heat treatments up to 75 °C |
| Air, oxygen (aeration); micro-oxygenation | Yes; micro-ox only early, against reduction | Air and gaseous oxygen allowed |
| Yeast hulls | Only Demeter or organic hulls | Yes ("yeast bark") |
| Brought-in yeast | Only certified-organic neutral yeast, and only for a justified stuck fermentation at 5 °Brix / 50 g/L of sugar or less | Yes (organic strains when available) |
| Fresh lees from dry wines | Not in the positive list | Up to 5 % of the volume, organic origin |

- Demeter works with a positive list: anything not listed is excluded.
- Demeter Austria is stricter and allows only spontaneous fermentation or the winery's own yeast (Austrian Wine, search summary). Rules can differ between national Demeter bodies. **Decision (product owner):** we don't know which body our users depend on, so the app follows the least strict rule, i.e. the international standard; growers under a stricter national body apply their own rules on top.
- What changed between the 2022 and 2026 versions of the wine chapter, none of which affects the fermentation advice: rectified grape must allowed for enrichment, albumin added to fining agents, tartaric acid up to 2.5 g/L by exemption for federation licensees, cross-flow filtration no longer needs an exemption, baking soda, tartaric acid and UV added for cleaning.
- 50 g/L of sugar is roughly 5 °Babo or 5 °Brix. Near the end, alcohol skews hydrometer readings, so the Demeter threshold would need a sugar test, not the hydrometer reading. The app does not use this exception (D19).
- **Implication:** the advice engine has two levels, and each advice is tagged with the level it belongs to (see "Spontaneous first: the advice ladder").

### Sulfur dioxide: when, how much, and the biodynamic limits

**When (OIV-OENO 631-2020, guidelines to reduce SO₂ in winemaking, read in full):**

- SO₂ is advised at least: at harvest when grapes are machine-picked (whites, rosés); before fermentation (grapes and must), especially for whites and rosés; **at the end of alcoholic fermentation, or of malolactic fermentation if there is one**; at bottling.
- Before fermentation, keep the addition **as small as possible and adapted to the must's pH**: SO₂ added then binds to acetaldehyde made later by the yeasts, which raises total SO₂ for nothing.
- **No SO₂ during alcoholic fermentation.** A fast fermentation does not need it, the added SO₂ binds uselessly, and yeasts can turn it into H₂S.
- Exception: before **restarting a stuck or sluggish fermentation**, a proper SO₂ addition is recommended to stop bacteria, together with yeast hulls.
- Grapes with botrytis need more SO₂: botrytis laccase resists it better than the grape's own enzymes. Musts from damaged grapes should be handled apart.
- A few days after an addition, measure free SO₂ again: binding is not instantaneous. Top up if needed.
- Yeasts make SO₂ themselves, up to 100 mg/L depending on strain and must (OIV); from a few mg to more than 50 mg/L (Sollazzo 2014, Rivista di Agraria).

**How much:**

- OIV reference values: **20–40 mg/L free SO₂** against oxidation; against microbes in the finished wine, **0.6 mg/L molecular SO₂** for dry wines and **≥ 0.8 mg/L** for sweet wines.
- pH changes everything. For ~0.8 mg/L molecular SO₂ you need about 14 mg/L free at pH 3.0, 44 at pH 3.5 and 87 at pH 3.8 (Winemaker Magazine, search summary; consistent with the formula above). A high-pH wine from a dry vintage (see water stress) needs much more SO₂ for the same protection.
- Practical doses from three French consultant oenologists (Réussir Vigne, Apr 2025): at harvest 4 g/hL for healthy grapes, 5–6 g/hL for damaged ones; one of them uses 2–3 g/hL and aims for at most 60 mg/L total at bottling. End of fermentation: 4–6 g/hL to reach 15–20 mg/L free. **Do not split doses**: splitting raises bound SO₂. Check monthly.
- After malolactic fermentation, wait a few days before adding SO₂: the bacteria keep consuming acetaldehyde for several days, and SO₂ added earlier would bind to it (Réussir Vigne 2016, quoting L. Vial). The same article quotes the IFV: 50–100 mg/L total is a realistic goal, but wines with no SO₂ at all remain too unpredictable to recommend.
- Unit help: 1 g/hL = 10 mg/L. Potassium metabisulfite (K₂S₂O₅) carries at most 57.6 % of its weight as SO₂ (2 × 64.07 / 222.3), so 10 g/hL of metabisulfite brings ≤ 57.6 mg/L SO₂.

**Limits on total SO₂ (mg/L):**

| Wine | Demeter (at bottling) | EU organic | EU conventional (Sollazzo 2014) |
| --- | --- | --- | --- |
| Red, dry | 100 (residual sugar < 5 g/L) | 100 (residual sugar < 2 g/L) | 150 |
| White / rosé / sparkling, dry | 140 (< 5 g/L) | 150 (< 2 g/L) | 200 |
| Red, ≥ 5 g/L sugar | 140 | conventional limit − 30 | — |
| White / rosé / sparkling, ≥ 5 g/L sugar | 180 | conventional limit − 30 | — |
| Sweet with botrytis | 360 | — | — |
| Sweet without botrytis | 250 | — | — |

- Demeter: "Sulphur dioxide is to be used to the minimum". Allowed forms: pure SO₂ (gas or solution), potassium bisulfite, potassium metabisulfite; effervescent tablets are forbidden (Demeter standard §7.12).
- EU organic: in years of severe fungal pressure the authority can temporarily raise the organic limit (Ceres 2022).
- Above 10 mg/L total, "contains sulphites" must be on the label (OIV; Sollazzo 2014).
- **Implication:** the app adds up the SO₂ the grower records per lot. That sum is only a lower bound, because yeasts also make SO₂. It is compared with the **dry-wine** limit for the lot's standard and colour (v1 covers dry wines only). Measured free and total SO₂ come later.

### Argon

- **Before fermentation, instead of SO₂:** OIV 631-2020 recommends inert gas in the phases most exposed to oxygen before fermentation (transfer after destemming or crushing, pressing, settling), and when running off whites and rosés. Gas suppliers market nitrogen or argon to protect crushed grapes and must and cut SO₂ (Air Products, Messer; commercial, search summaries). The OIV still pairs inert gas *with* SO₂ for whites, so no source says argon fully replaces SO₂; the app treats argon as the default pre-fermentation protection and SO₂ before fermentation as an optional extra (see the ladder).

- An inert gas heavier than air (1.78 g/L, vs 1.29 for air and 1.25 for nitrogen) that, unlike CO₂ (1.98 g/L), barely dissolves in wine. So it is the gas of choice for blanketing a headspace near bottling; nitrogen is too light to form a layer (Crowe, Winemaker Magazine). Pour it slowly, parallel to the surface. Some mixing with air always happens: a full vessel protects better than any gas.
- OIV 631-2020 recommends inert gas (argon, nitrogen, CO₂ or mixes) when running off whites and rosés, for receiving tanks and pipes, for headspaces that cannot be avoided, and during filtration and bottling. It is one of the main levers to **use less SO₂**.
- **Demeter:** argon is in the general list of approved processing aids "as inert gas/processing aid for all product groups" (Demeter standard §3.3, table 1). But the wine chapter names only CO₂ and N₂ as **bottling** aids (§7.12.4). Decision (product owner): the app allows argon at every step, bottling included, on the strength of the general list.
- **EU organic:** allowed, but not for sparging (bubbling gas through the wine) (Ceres 2022).
- **Implication:** argon is a level-1 (biodynamic) advice: "inert the receiving tank / headspace", especially for whites and rosés and for lots kept with little SO₂.

### Water stress → fermentation risks

*Not in v1: a nice-to-have for later (product owner, 30 Oct 2026). Kept here so the research is not lost.*

**Effect on the must.** Five vintages (2021–2025) of must analyses from 140+ parcels in the canton of Vaud (Chasselas, Pinot noir, Gamay) (Aleid-Germanier, Verdenal, Zufferey, Viret 2026, *Agrarforschung Schweiz*):

- Hot, dry vintages (2022, 2023) give more sugar, less acidity and much less yeast-assimilable nitrogen (YAN). Malic acid in particular drops under water stress and heat.
- 2022, the driest year (674 mm of rain from January to October vs a 937 mm normal at Pully, −264 mm), had the lowest average YAN: 119 mg N/L, vs 154 in the wet 2024 (1107 mm). Average sugar was 90 °Oe in 2022 vs 82 in 2024.
- Regions with deep-rooting soils (Chablais, Lavaux) keep more YAN; shallow or compact soils suffer more "hydro-nitrogen" stress.
- Chasselas is often below the 140 mg N/L threshold, and loses ~15–20 % of its YAN between veraison and harvest.
- Low YAN means slow or incomplete fermentations, residual sugar, weaker aromas and bitterness. Adding nitrogen in the cellar only partly makes up for it.
- Moderate water stress during ripening is desirable; earlier stress harms the vine.

No Italian source with plant water-stress thresholds was found (searched again on 25 Oct 2026); French and English sources are enough (product owner).

Same picture from other sources: dry, hot vintages give more sugar, less acidity and less YAN, and moderate stress during ripening cuts malic acid and YAN (OENO One 2020 / IVES summaries, search only). Italian ripening thresholds for YAN (APA): 150 mg/L for a safe fermentation, 250 mg/L for quality (Agroscope Italian note / Lallemand data sheets, search only).

**How much water is "water stress"?** There is no fixed amount of rain. Stress depends on what the soil can store, what the vine and the air take out, and when it happens. It is measured on the plant or estimated from a soil water balance:

| Measure | No stress | Weak | Weak → moderate | Moderate → severe | Severe | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Predawn leaf water potential (pressure chamber) | > −0.2 MPa | −0.2 to −0.3 | −0.3 to −0.5 | −0.5 to −0.8 | < −0.8 MPa | IFV Occitanie |
| Fraction of soil water still available to the vine (FTSW, water balance model) | > 36 % | 21–36 % | 7–21 % | 1–7 % | < 1 % | IFV Occitanie |

- **Soil reserve (réserve utile):** 50–300 mm depending on soil and rooting depth. Below 100 mm the parcel is very sensitive to drought, 100–200 mm moderately, above 200 mm little (Réussir Vigne 2017).
- **Consumption:** about 1.5 mm/day during active growth, ~180 mm over three months (Réussir Vigne 2017).
- **Water balance:** soil water change = rain + irrigation − vine transpiration − soil evaporation − runoff − drainage. The simple version is rain − ET₀ × Kc (Italian agronomy course material, search only). The Riou dryness index used by the OIV applies it from April to September with a 200 mm starting reserve (Riou 1994; Tonietto & Carbonneau 2004; R `ClimClass::RDI` documentation).
- **Timing:** avoid stress before fruit set; controlled stress between fruit set and veraison limits shoot growth and berry size; reds tolerate stress well after veraison (Réussir Vigne 2017; search summaries).
- **Implication — what the app can estimate:** Open-Meteo gives daily `et0_fao_evapotranspiration` and `precipitation_sum`, and `past_days` / `start_date` work for them. Stored next to rain in `WeatherHistory`, they give a per-parcel balance from 1 March: FTSW = (reserve + Σ rain − Σ ET₀ × Kc) / reserve, clamped to 0–100 %, then classified with the IFV FTSW classes. Two unknowns per parcel: the reserve, an editable number on each parcel (default 150 mm; decided with the product owner), and Kc (vine canopy, varies by stage; a source still needs to be found). The season summary then says, for example, "Dry season: estimated water stress from July → expect a slower fermentation, plan yeast hulls".

### Season → fermentation risks

*Not in v1: feeds the season summary, which comes later.*

| Season signal | Risk in the cellar | Source |
| --- | --- | --- |
| Rainy last weeks before harvest | Botrytis and sour rot | Rainy vintages bring downy mildew, then botrytis, aggressive near harvest (MeteoWeb 2014; L'Adige) |
| Botrytis on the grapes | Thiamine (B1) eaten before harvest → sluggish or stuck fermentation, volatile acidity, SO₂-binding compounds; laccase browning; glucans block clarification | Duncan & Divol 2022 (Wineland); Virginia Tech Vintner's Corner |
| Oidium (powdery mildew) during the season | Damaged berries are more open to botrytis | Arezzo / regional bulletins |
| Sulfur sprayed less than ~30 days before harvest | Elemental sulfur turns into H₂S during fermentation | AWRI (30-day withholding period); research summary: below 10 µg/g when the last spray was more than 35 days before harvest |
| Late copper sprays | Copper stresses or kills yeast → incomplete fermentation, off-aromas | Michigan State University; AWRI |
| Agrochemical residues in general | Fermentation inhibitors | AWRI 2013 |

- **Implication:** the summary uses what the grower records: treatments per disease, including treatments against botrytis and sour rot once they are in the catalogue (D15), the grapes' health at harvest (Q9), and the last sulfur and copper dates. Rain is shown as context but **never turned into a botrytis risk**: the grower tells the app about botrytis, the app does not deduce it (product owner). All parcels count, as the issue says.

## Proposed design

### Goals and non-goals

**v1 goals:**

- **Goal:** record readings (must weight in the grower's unit, temperature, pH) and additions (yeast, pied de cuve, yeast hulls, argon, SO₂…) per lot, from the phone, in the cellar.
- **Goal:** plot the fermentation: one curve per lot, readings and additions on the same time axis.
- **Goal:** show on the same plot what a **normal fermentation** looks like for the grower's choices (colour, spontaneous / pied de cuve / selected yeast, temperature), so they see when theirs drifts away from it.
- **Goal:** simple checks that say "normal / slowing / stopped / too hot / too cold / low pH", tuned by mode and colour.
- **Goal:** advise **when to add substances**: spontaneous fermentation is the default path, every advice starts at the biodynamic level (pied de cuve, argon, temperature, aeration, Demeter/organic yeast hulls, SO₂ at the end) and only escalates when the curve is clearly in trouble. Each advice says which level it belongs to and whether following it keeps or loses Demeter certification.

**Later (not in v1):** a season summary of cellar risks (rain, diseases including botrytis, sulfur and copper before harvest), the water balance and water stress, SO₂ analyses and molecular SO₂, off-dry and sweet wines, malolactic fermentation.

**Non-goals:**

- **Non-goal:** certifying anything. The app quotes the standards; the grower's certifier has the last word.
- **Non-goal:** exporting fermentations.
- **Non-goal:** conventional winemaking. A lot follows biodynamic or organic rules, and the app never suggests inputs outside the organic list.
- **Non-goal:** yeast nutrients other than hulls. The app neither suggests nor lists them.
- **Non-goal:** oenological tannins, including gall tannin: not in the Demeter positive list for wine (tannic acid is listed only for sweeteners and spirits), so the app never suggests them.
- **Non-goal:** following malolactic fermentation, ageing and bottling. The SO₂ advice only says that a wine meant to do malolactic fermentation should finish it first.
- **Non-goal:** connected sensors (density probes exist, e.g. those in Réussir Vigne; manual entry first).
- **Non-goal:** must clarification and turbidity (débourbage, NTU). Too-clear musts can ferment slowly, but the targets found were not solid enough (product owner: out of scope for now).
- **Non-goal:** lab analyses. The app asks only for what winemakers measure themselves: must weight, temperature, pH (optional) and a sugar test at the end (optional).
- **Non-goal:** choosing which parcels go into which vat (the season summary, later, counts all parcels, as the issue says; see D4).

### Questions asked when creating a fermentation

The grower creates a lot in the cellar, on the phone, often with wet hands. So the form asks **only what the first checks need**, with defaults, and the rest is optional: shown as "Add details" on creation and as prompts on the lot page when an advice would use it. Every question below says what it feeds; a question that feeds nothing is not asked. One exception: the harvest date (Q5) is required now so that the later season summary can cover v1 lots (product owner).

**Required (step 1 — one screen):**

| # | Question | Answers | Used for | Field |
| --- | --- | --- | --- | --- |
| Q1 | Name of the vat | Text ("Vasca 1") | List | `name` |
| Q2 | White, rosé or red? | White · Rosé · Red | Potential alcohol factor (17 vs 18 g/L per % vol), temperature ranges (whites 12–18 °C, reds 20–28 °C, alert > 32 °C), SO₂ limit (Demeter 140 vs 100 mg/L dry), normal band | `color` |
| Q3 | How will it ferment? | Spontaneous (default) · Pied de cuve · Selected yeast | How long the vat can wait before "Not started", advice ladder, Demeter status | `mode` |
| Q4 | Which rules do you follow? | Biodynamic (default) · Organic | Highest advice level shown, SO₂ limit, allowed inputs. With "Selected yeast" (Q3), only Organic can be chosen, and the form says why (D19) | `standard` |
| Q5 | When were the grapes picked? | Date (last picking day if several) | Days between last sulfur/copper spray and harvest, rain in the 30 days before harvest (season summary, later) | `harvestedAt` |
| Q6 | When did the must go into the vat? | Date, default today | Day 0 of the curve and of the band, start of the "Not started" window | `filledAt` |
| Q7 | First reading | Unit (Babo · Brix · Oechsle · density; default: the one used for the last lot, Babo for the first), must weight, temperature | Baseline of the curve: ⅓ of the drop for the yeast-hulls hint, the drop that shows the fermentation has started, potential alcohol (17 g/L of sugar per % vol for white and rosé, 18 g/L for red) | `mustWeightUnit`, first `FermentationReading` |

**Recommended (step 2 — "Add details", each skippable):**

| # | Question | Shown when | Answers | Used for | Field |
| --- | --- | --- | --- | --- | --- |
| Q8 | Volume in the vat | Always | Litres | Turns g/hL advice into grams to weigh (yeast hulls, SO₂) | `volumeL` |
| Q9 | How healthy were the grapes? Were they sorted? | Always | Healthy · Some rot · Much rot (botrytis / sour rot); sorting: none · in the vineyard · at the sorting table | SO₂ dose (4 g/hL healthy vs 5–6 damaged), higher SO₂ need with botrytis (OIV); later together with the botrytis treatments recorded in the vineyard (D15) | `grapeHealth`, `sorting` |
| Q10 | Did you protect the must at crush or in the press? | Always | Nothing · Argon / inert gas · SO₂: dose (g/hL of SO₂ or metabisulfite), date | Argon: curve marker. SO₂: starts the SO₂ budget | first `INERT_GAS` or `SO2` addition |
| Q11 | Pied de cuve: when was it started, what share of the volume? | Mode = pied de cuve | Date; % of the vat's volume (often 5–10 %) | Curve marker | `PIED_DE_CUVE` addition, dose in % of volume |
| Q12 | Which yeast, how much? | Mode = selected yeast | Product, g/hL; organic? | Curve marker on the day the must went into the vat | `YEAST` addition |
| Q13 | Can you cool or heat the vat? | Always | No · Cool · Heat · Both | Only shows temperature advice the grower can act on (Demeter allows heating/cooling to steer the fermentation, red mash up to 35 °C) | `temperatureControl` |
| Q14 | pH of the must | Always | Number | pH ≤ 3.0 warning | first reading (`ph`) |

Not asked here: when the fermentation started. The vat is created on harvest day, usually before that; the grower records the start later, from the vat's card (D18).

Not asked either: soil reserve and irrigation (they belong to the parcel, for the water balance, later), and the style of wine: v1 assumes every lot is meant to be dry. Skin maceration, whole bunches, cap management and vat material are left for later: nothing in v1 uses them.

### Data model

```prisma
enum FermentationMode {
  SPONTANEOUS
  PIED_DE_CUVE
  INOCULATED
}

/// How far the grower accepts advice to go (see the advice ladder).
enum FermentationStandard {
  BIODYNAMIC
  ORGANIC
}

enum WineColor {
  WHITE
  ROSE
  RED
}

/// The unit the grower reads on their hydrometer.
enum MustWeightUnit {
  BABO
  BRIX
  OECHSLE
  DENSITY
}

enum GrapeHealth {
  HEALTHY
  SOME_ROT
  MUCH_ROT
}

enum GrapeSorting {
  NONE
  VINEYARD
  SORTING_TABLE
}

enum TemperatureControl {
  NONE
  COOLING
  HEATING
  BOTH
}

enum DoseUnit {
  G_PER_HL
  PERCENT_VOLUME
}

enum FermentationAdditionKind {
  YEAST
  PIED_DE_CUVE
  YEAST_HULLS
  AERATION
  SO2
  INERT_GAS
  OTHER
}

/// One container of must followed as one alcoholic fermentation.
model Fermentation {
  id          String           @id @default(cuid())
  userId      String
  name        String           // "Vasca 1"
  vintage     Int
  mode        FermentationMode @default(SPONTANEOUS)
  standard    FermentationStandard @default(BIODYNAMIC)
  color       WineColor
  harvestedAt DateTime         // Q5: pre-harvest windows
  filledAt    DateTime         // Q6: when the must went into the vat, day 0 of the curve
  startObservedAt DateTime?    // D18: when the grower saw the fermentation start; null until recorded
  mustWeightUnit MustWeightUnit // Q7: fixed once the lot has readings
  // Optional details (Q8–Q14)
  volumeL            Float?
  grapeHealth        GrapeHealth?
  sorting            GrapeSorting?
  temperatureControl TemperatureControl?
  optedInAt   DateTime?        // D8: when the grower chose to see advice beyond `standard`
  endedAt     DateTime?
  createdAt   DateTime         @default(now())
  updatedAt   DateTime         @updatedAt
  user        User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  readings    FermentationReading[]
  additions   FermentationAddition[]

  @@index([userId, vintage])
}

/// A reading of the must at a point in time; at least one measure is set.
model FermentationReading {
  id             String       @id @default(cuid())
  fermentationId String
  measuredAt     DateTime
  mustWeight     Float?       // as read, in the lot's mustWeightUnit; below 0 (density: below 1) near the end
  temperatureC   Float?
  ph             Float?
  sugarGL        Float?       // sugar test (end of fermentation)
  createdAt      DateTime     @default(now())
  fermentation   Fermentation @relation(fields: [fermentationId], references: [id], onDelete: Cascade)

  @@index([fermentationId, measuredAt])
}

/// Something added to the must: yeast, yeast hulls, SO₂…
model FermentationAddition {
  id             String                   @id @default(cuid())
  fermentationId String
  addedAt        DateTime
  kind           FermentationAdditionKind
  productName    String?
  dose           Float?
  doseUnit       DoseUnit?                // g/hL by default; % of volume for a pied de cuve
  organic        Boolean?                 // Q12: certified-organic yeast
  adviceLevel    FermentationStandard?    // set when recorded from an advice; ORGANIC on a biodynamic lot makes the lot organic (D8)
  createdAt      DateTime                 @default(now())
  fermentation   Fermentation             @relation(fields: [fermentationId], references: [id], onDelete: Cascade)

  @@index([fermentationId, addedAt])
}
```

Migrations come from `npx prisma migrate dev --name <short_description>` after editing the schema; no hand-written SQL. `filledAt` replaces the first version's `startedAt` column, which is dropped without copying its values: nobody had used the feature in production yet (product owner). The migration only runs on an empty `Fermentation` table.

### Decisions

| # | Decision | Why |
| --- | --- | --- |
| D1 | The grower picks the unit per lot (Babo, Brix, Oechsle, density); readings are stored as typed and converted to density in code (`lib/cantina/must-weight.ts`) | Growers may be in Italy, France, Switzerland, England… (product owner). Storing what was typed keeps the reading exact; one internal scale means each check is written once. The unit is fixed once the lot has readings, so a curve never mixes units |
| D2 | One table per kind of event (readings, additions) | Readings are numeric series for the chart; additions are point events with a product and dose |
| D3 | `mode` and `color` on the lot | They change the thresholds: start window (mode) and temperature range (colour) |
| D4 | No parcel link in v1; the season summary uses all the user's parcels | What the issue asks for. A `parcels` relation can be added when growers vinify parcels apart |
| D5 | Yeast is an addition of kind `YEAST`, not a field on the lot | The issue asks "how much and when"; a second inoculation (restart) is just another row |
| D6 | Doses in g/hL by default, with a unit per addition: % of volume for a pied de cuve | g/hL is the unit of the data sheets and of the EU 40 g/hL limit for yeast hulls; a pied de cuve is a share of the vat |
| D7 | `mode` defaults to `SPONTANEOUS`, `standard` to `BIODYNAMIC` | The feature exists to help spontaneous and biodynamic fermentation; the grower lowers the standard, never the app |
| D8 | Seeing advice beyond the lot's `standard` needs an explicit opt-in on that lot; **seeing changes nothing, following does** | Following a non-biodynamic advice can cost the certification for the whole vat; the grower must choose it knowingly. The opt-in (with its date) only reveals level 2; the lot becomes `ORGANIC` when the grower records an addition from that level, or any yeast (D19) (as in the [Cantina v1 design](https://claude.ai/artifact/YV444cNjYQzUj3fcFFvjpu)). That is **permanent**: editing or deleting the addition never makes the lot biodynamic again, because the app cannot know whether the product really stayed out of the vat, and must never wrongly say a vat is still Demeter. The server decides the level and saves the addition and the switch together |
| D9 | Pied de cuve is both a mode (the vat was started with one) and an addition kind (when it was added, how much) | Same pattern as yeast in D5 |
| D10 | SO₂ additions stored like other additions (`SO2`, dose in g/hL of SO₂ equivalent; metabisulfite converted on input at 57.6 %) | One timeline for the curve and the budget; the conversion is stoichiometric |
| D11 | v1 assumes dry wines: no target-style question, dry-wine SO₂ limits only | Simplest first version (product owner); off-dry and sweet come in another iteration |
| D12 | Seven required questions (Q1–Q7), the rest optional and asked again only when an advice needs it | Creation happens in the cellar on a phone; every extra required field is a reason not to start. Defaults (spontaneous, biodynamic, today) cover the common case |
| D13 | The starting pH lives on the first reading, not on the lot | Same field as later readings, one place for the chart |
| D14 | Pied de cuve reminder: estimated harvest = first `FLOWERING` observation of the year + 100 days, on the parcel that flowered first; reminder 14 days before | Tied to the harvest, which follows flowering by about 100 days (product owner). 14 days leaves time to pick the starter up to a week early, and some margin if harvest comes sooner than 100 days. No `FLOWERING` observation, no reminder. Vineyard parcels only, the grower's own and those shared with them. It shows until the estimated harvest day, and goes once a vat of this year's vintage exists |
| D15 | Later: add Botrytis and Sour rot to the disease catalogue (seed), with Botrytis stage levels from the matrix in `design-docs/phenological-stage.md` | Growers record their treatments against botrytis like any other; the season summary reads them instead of guessing from rain |
| D16 | "Slowing" comes from the daily drop only; the normal band is a visual guide and never sets a status | The band is not validated yet; comparing a vat with itself does not depend on it (product owner) |
| D17 | A reading can be taken from the day the must went into the vat, at any time that day, never on an earlier day. The **baseline** is the earliest reading with a must weight; at the same time, the one created first | A past filling day is stored as noon, so a reading from that morning is real and comes before the creation reading. The dialog checks the grower's local day; the server, which does not know it, allows 25 h before `filledAt` |
| D18 | The **observed start** is its own optional date, recorded with one tap on the card. A clear drop in must weight (3 °Oe) also counts as started, without a tap. Day N, the band and the curve keep counting from the filling | The vat is created before the fermentation starts (product owner). The band's slowest curve already includes the start delay, so moving day 0 to the observed start would count it twice. A grower who forgets to tap still gets the right status. The tap saves the server's time; a corrected date follows the same rule as readings (D17) and is never in the future |
| D19 | **Any yeast makes the lot organic**: from an advice, with the general button, by editing an addition, or as selected yeast when the lot is created | Product owner, 8 Dec 2026. Demeter has one exception, certified-organic neutral yeast for a fermentation stopped at 50 g/L or less; the app leaves it out on purpose, so the rule stays simple and a lot with yeast is never shown as biodynamic. The dialog says it before saving |

### Normal fermentation band (`lib/cantina/fermentation-reference.ts`)

The curve shows, behind the grower's readings, a shaded band of where a normal fermentation would be for this lot. Pure function of the lot's choices and its first reading, unit-tested.

The band is the area between a **fastest** and a **slowest** normal curve. Both use the same shape, stretched over a different number of days:

| | White, rosé | Red | Source |
| --- | --- | --- | --- |
| Fastest: days to dry | 10 | 7 | iDealwine; Winegrowers Supplies; AWRI |
| Slowest, selected yeast: days to dry | 42 | 14 | Winegrowers Supplies; AWRI |
| Slowest, pied de cuve: days to dry | 45 | 17 | Proposal, between the two |
| Slowest, spontaneous: days to dry | 49 | 21 | UC Davis: about a week more than with added yeast |

- **Start:** the baseline (D17), usually the first reading (Q7), drawn at `filledAt`. Earlier readings from the filling day are drawn at day 0. The observed start (D18) is marked on the curve and does not move the band. **End:** density 0.995 (dry).
- **Start delay** (from the filling): none on the fastest curve. The slowest curve stays flat for the "Not started" window of the mode (48 h, 72 h or 120 h), then drops over the remaining days. The delay is part of the days above.
- Rosé uses the white durations (proposal; no source found). Temperature does not change the band in v1.
- Additions are markers only; the band does not move when the grower adds something.
- The band says "inside / outside normal". It is not a prediction and never sets the status (D16).
- Labelled experimental; durations and delays tuned on real curves after the first vintage.

The shape is read off AWRI's chart (approximate). The constants carry their source in the code, like every sourced number in `lib/cantina/`:

```ts
/**
 * Share of the total drop done at each tenth of the fermentation's duration.
 * Read off the "optimal fermentation" curve (13 °Baumé to 0 in about 250 h):
 * AWRI, Fermentation calculator,
 * https://www.awri.com.au/industry_support/winemaking_resources/wine_fermentation/fermentation_calculator/
 */
const NORMAL_DROP_SHARE = [
  0, 0.04, 0.11, 0.23, 0.38, 0.53, 0.69, 0.82, 0.92, 0.96, 1,
] as const;
```

Between two points the curve is a straight line. Density at time *t* = first density − share(*t*) × (first density − 0.995).

### Curve checks (`lib/cantina/fermentation-curve.ts`)

Pure functions over the vat, its readings and the time now, unit-tested like `lib/phenology.ts`. Only the wait for the start and the time given to a recorded start depend on now; the other checks are about the last reading. Each returns a status and a translation key, never a number dressed as precision. They work on density (D1), so they give the same result whatever unit the grower reads. A **plateau** is a drop of less than 1 °Oe, or a rise, between two readings at least 12 h apart (proposal), so two readings taken minutes apart never count as one. With sugar left, a white only counts as stopped once the plateau has lasted four days: less than 1 °Oe since a reading at least 96 h older.

A vat has **started** as soon as one of these is true:

- a must weight is at least 3 °Oe below the first one (proposal). Less can be one step of the hydrometer;
- a must weight taken after the "Not started" window is at least 3 °Oe below the highest one before it, and still dropping (no plateau). A must can get sweeter after the first reading; one that rises and only settles back has not started;
- a density is 1.000 or less;
- the grower recorded the start (D18).

One reading is enough: a small rise later does not take the start back. Vats without a recorded start follow the first three rules, so one that is clearly dropping or finished does not wait for a tap.

Two values are used by several checks:

- **Share fermented** = (first °Oe − current °Oe) / (first °Oe + 5), from 0 at the first reading to 1 at density 0.995.
- **Sugar fermented** (g/L) = share fermented × starting sugar, where starting sugar is estimated from the first reading (Babo × 10 × density). Example: a must at 90 °Oe holds about 198 g/L, so 50 g/L is gone at about 66 °Oe.

| Check | Rule (proposal) | Source |
| --- | --- | --- |
| Waiting to start | Not started, and less than 48 h (inoculated), 72 h (pied de cuve) or 120 h (spontaneous) since the must went into the vat. Normal, even with one reading or none | Same windows as "Not started" |
| Not started | Still not started once that window has passed | Windows to validate; spontaneous starts slower (Italian sources; up to about 4 days in López et al. 2000) |
| Fermenting | Started, but too early to say how it goes: a recorded start without a clear drop yet, for 48 h (whites: 96 h) or while the must weight still drops slowly; a clear drop between readings less than 12 h apart; or, inside the "Not started" window, a last must weight back within 3 °Oe of the highest one. Normal | Proposal |
| Too few readings | A recorded start older than that, with no must weight taken since to confirm it; or a single must weight at density 1.000 or less. To check: the grower has to take a reading | Proposal |
| Slowing | Daily drop below ⅓ of the best daily drop so far while density > 1.010 | Idea from AWRI "see the slowdown before the stop"; thresholds to validate. Known false alarm: UC Davis' healthy spontaneous curve has one very fast day, after which this rule would say "Slowing". The only effect is level 1 advice |
| Stopped / stuck | Plateau with density > 1.000, once the must weight has clearly dropped. After a recorded start without a clear drop: only from a reading taken at least 48 h after it (whites: 96 h), so the must weight has time to drop, and a vat that never drops is not hidden. Whites: only after four days; until then "Slowing" can show above 1.010, and nothing below it | BNIC plateau rule; four days for whites from Parpinello et al. 2020. Rosés keep the short rule: no source for them yet |
| Finished? | Plateau with density ≤ 1.000: "confirm with a sugar test (< 2 g/L)" | BNIC |
| Temperature | Range shaded on the chart: white 12–18 °C, rosé 14–20 °C (proposal), red 20–28 °C. "Too cold" below the range; for whites a note that activity drops below 15 °C. "Too hot" above the range for whites and rosés; for reds warn above 30 °C, alert above 32 °C | AWRI; Vinetur; Réussir Vigne |
| pH | Warn at ≤ 3.0 | AWRI |
| Aeration hint | Sugar fermented ≥ 50 g/L, share fermented still below ½ (proposal), and no `AERATION` addition yet → "Good moment to aerate the must". If the yeast-hulls hint is due too, both show in one card | OIV Code II.2.1.1; Rosenfeld et al. 2003 |
| Yeast-hulls hint | Share fermented ≥ ⅓, and no `YEAST_HULLS` addition yet → "Good moment for yeast hulls (20–40 g/hL, max 40) — Demeter/organic hulls for a biodynamic lot". Shown earlier when "Slowing" | Osborne 2018; Lallemand; AEB/Enartis data sheets; López et al. 2000 (20 g/hL); Demeter standard |

### Spontaneous first: the advice ladder (`lib/cantina/fermentation-advice.ts`)

Every advice belongs to one level. The app shows the lowest level that fits the situation, never more than the lot's `standard` allows unless the grower opts in (D8).

The main path of a lot, with its status in bold and the advice below it:

```mermaid
flowchart TD
    waiting["<b>Waiting to start</b><br/>Argon; SO₂ at crush, folded"]
    notStarted["<b>Not started</b><br/>Argon"]
    going["<b>Fermenting</b>, then <b>Normal</b><br/>Air once 50 g/L of sugar is gone<br/>Yeast hulls at ⅓<br/>Otherwise: measure twice a day"]
    few["<b>Too few readings</b><br/>New reading"]
    slowing["<b>Slowing</b><br/>Yeast hulls now, air if due"]
    stopped["<b>Stopped</b><br/>Sugar test, yeast hulls"]
    finished["<b>Finished?</b>"]
    sugarLeft["Wait before SO₂, test again"]
    done["One SO₂ dose within the limit<br/>Argon in tank and headspace"]
    options{{"Organic options<br/>(biodynamic lot: after the warning)"}}
    organic(["Yeast or fresh lees recorded:<br/>the lot is organic, for good"])

    waiting -->|"start recorded, or clear drop"| going
    waiting -->|"48, 72 or 120 h without a start"| notStarted
    notStarted -->|"start recorded, or clear drop"| going
    going -->|"start recorded, no must weight since"| few
    few -->|"new must weight"| going
    going <-->|"drops much less, or faster again"| slowing
    going -->|"no more drop, sugar left"| stopped
    slowing -->|"no more drop, sugar left"| stopped
    stopped -->|"drops again"| going
    going -->|"no more drop, density 1.000 or less"| finished
    finished -->|"no sugar test yet, or below 2 g/L"| done
    finished -->|"test at 2 g/L or more"| sugarLeft
    sugarLeft -->|"test below 2 g/L"| done
    stopped -->|"test below 2 g/L"| done
    notStarted -.-> options
    stopped -.-> options
    options -.-> organic
    organic -.->|"48 h to work, then the readings decide"| going
```

Not drawn, to keep it readable: advice on a temperature out of range (until the end); a request for a new reading when the last must weight is 48 h old (from "Not started" until the end); and yeast recorded without an advice, which makes the lot organic in any state (D19).

| Level | When it is offered | Advice (examples) |
| --- | --- | --- |
| 1 — Biodynamic | Always; the only level while the curve is normal or "Slowing" | Before harvest: prepare a pied de cuve (reminder two weeks before the estimated harvest, D14). At crush and pressing: protect the must with argon. During: keep the temperature in range (heat or cool), aerate once about 50 g/L of sugar is gone, Demeter/organic yeast hulls at ⅓ of the fermentation, measure twice a day, no SO₂ during fermentation. After: inert tanks and headspace with argon, one SO₂ dose of 4–6 g/hL at the end of fermentation, within the lot's limit. |
| 2 — Organic (loses Demeter) | As soon as the lot is "Stopped" or "Not started" | Selected organic yeast, fresh lees from a dry wine (≤ 5 %), SO₂ up to the organic limit |

- On a biodynamic lot, level 2 is hidden behind a "Show non-biodynamic options" action, offered only when its conditions are met. On an organic lot it shows directly. The confirmation says the vat would lose Demeter **if the grower follows one of them**, asks to tick "I understand", and records the opt-in date. Only the grower can hide them again, next to the options or from "About this vat"; other vats are not affected. Recording an addition from level 2 makes the lot organic (D8).
- On a "Stopped" lot without a sugar test since the must weight stopped dropping, the app asks for one, next to the other advice: near the end the hydrometer cannot tell how much sugar is left.
- A sugar test below 2 g/L means the fermentation is finished, whatever the hydrometer says. On a "Finished?" lot, a current test of 2 g/L or more holds back the SO₂ advice: there is still sugar to ferment.
- **Old readings:** when the last must weight is 48 h old or more (proposal), the app asks for a new one instead of giving advice that depends on the curve. A finished lot is exempt, since nothing moves any more. An old temperature is asked for again in the same way. A "Not started" lot still offers level 2 at once, after the request for a reading.
- **After yeast or fresh lees are recorded**, level 2 pauses for 48 h (proposal), to give them time to work.
- **Order:** temperature first, then a new reading or sugar test, then aeration and hulls; level 2 last, under its own title. Only the first advice is open, the others show their title and level. "Measure twice a day" shows only when there is nothing else to consider during the fermentation.
- **Temperature** advice only suggests what the lot can do (Q13: cool, heat, both); without an answer, it asks. For rosés it says that the range is our own estimate.
- **Recording from an advice** opens the "New addition" dialog with the kind already chosen. The server checks that the kind matches the advice and that level 2 was opted in to. Fresh lees are recorded as "Other" without a dose, since that dose is in g/hL and theirs is a share of the volume.
- **Yeast recorded without an advice** makes the lot organic too, without the opt-in (D19).
- The higher organic SO₂ limit (whites and rosés) is a line of information among the level 2 options, not something to record.
- Every advice links to its source and says "consider", never "add".
- **SO₂ before fermentation** is a very optional suggestion: never a hint, never a warning. It only appears folded under the argon advice ("If you also want SO₂ at crush: keep it small and adapted to pH; 4 g/hL for healthy grapes, 5–6 g/hL for damaged ones"), because OIV and Demeter both ask for the minimum and no source covers spontaneous fermentation specifically. It shows only while the lot is "Waiting to start", and goes once the lot has SO₂.
- Escalation triggers are proposals: tune them on the first vintage, like the curve thresholds.

### SO₂ timing and limit (`lib/cantina/fermentation-so2.ts`)

**v1:**

- **Limit** from the lot's `standard` and `color`: the dry-wine rows of the table in the research section (D11).
- **Near the limit** from 80 % of it: "consider not adding more".
- **Added so far**: the sum of `SO2` additions in mg/L, shown as "at least" (yeasts make SO₂ too).
- **Hints:** "No SO₂ during fermentation" once the vat has started (by a drop or a recorded start) and until it is finished; "Good moment to sulphite" once the fermentation is finished, with the note "if you want malolactic fermentation, wait until it is over" (OIV); "Above 80 % of the limit" before any further addition; "Restarting a stuck fermentation: a small SO₂ addition first, with yeast hulls" (OIV).
- Dose shown at the end of fermentation: 4–6 g/hL (Réussir Vigne 2025), capped so that the sum stays within the lot's limit. No dose is shown from 80 % of the limit, or when an SO₂ addition was recorded without its dose: the app asks for that dose first.
- Only SO₂ added since the density reached 1.000, or since a dry sugar test, counts as the dose at the end. SO₂ at crush does not.
- Doses in g/hL are also given in grams for the lot's volume, rounded down, and for SO₂ in metabisulfite too. Recording SO₂ shows the sum it would give against the limit.

**Later:** measured free and total SO₂ replacing the sum, molecular SO₂ from free SO₂ and pH, and a dose helper from a free SO₂ target.

### Season summary (`lib/cantina/fermentation-season.ts`) — later

For the lot's vintage, across all the user's parcels:

- Rain since 1 March and in the 30 days before `harvestedAt` (sum of `cumulativePrecipitation` over the parcels' weather tasks; average across tasks).
- Number of treatments per disease (`Treatment.diseaseIds`) this year.
- Days between the last sulfur application and harvest; days between the last copper application and harvest.
- Derived risk lines, all level 1: "Botrytis this season → plan a pied de cuve and yeast hulls" (botrytis or sour-rot treatments recorded this year, or Q9 = some/much rot), "Sulfur within 30 days of harvest → H₂S risk", "Late copper → yeast stress", "Dry season / water stress → slower fermentation likely: plan yeast hulls" (water balance from "Water stress → fermentation risks").

Reads go through `lib/data-fetcher.ts`. If #74 lands first, "the user's parcels" follows its membership rule instead of `Parcel.userId`.

### UX

- The fermentations live in **Cantina**, the cellar section of Agricolala, sharing its users and data (PR #113). It was first built as a second app called "Cantinanana"; in Dec 2026 it became a section, at `/[lang]/cantina` (the old `/[lang]/cantinanana` addresses redirect there). Design: [Cantina v1 design](https://claude.ai/artifact/YV444cNjYQzUj3fcFFvjpu), made before the 7 Dec 2026 review. Where the mockups differ from this doc (name, Babo only, four advice levels, conventional rules, questions since removed, two apps instead of two sections), this doc wins. The header always shows Agricolala; for users with cellar access, the name opens a section menu (Vineyard / Cellar; it: Vigneto / Cantina; fr: Vigne / Cave). Bottom navigation in the cellar: **Vasche · Profilo**; the section menu is the way back to the vineyard. Desktop: the same two entries in the sidebar.
- List page ("Vasche"): lots grouped into **Da controllare** (not started, too hot, too cold, low pH, stuck, slowing, too few readings) and **Nella norma** (waiting to start, fermenting, normal, probably finished); each card shows name, colour, mode, day (while waiting: how long the must has been in the vat) and time since the last reading, the last reading, the status chip (label + icon, never colour alone) and a sparkline of the curve over its normal band. The pied de cuve reminder (D14) shows at the top of this page, before any vat exists. Empty state for the first vintage. "New vat" dialog in two steps: Q1–Q7 on one screen, then "Add details" (Q8–Q14, only those that apply to the mode), skippable. On the lot page, a missing detail is asked inline when an advice needs it (e.g. "How healthy were the grapes?" next to the SO₂ advice).
- Recording the start, on the card and on the lot page:
  - While the vat is "Waiting to start" or "Not started", its status chip has a second half, the **"Mark as started"** button, so that the status and what to do about it are in one place. A tap saves at once: no modal, no confirmation. Other problems (temperature, pH) keep their own chips below it.
  - The chip changes to "Fermenting" straight away and its button becomes "Undo" for 8 seconds, then only the chip stays. During that time the card keeps its place in the list. If the save fails, the app says so and the vat goes back to waiting. A double tap saves once and never presses "Undo".
  - "Undo" only removes the start its own tap recorded. If the start was already recorded on another device, the first one is kept and there is no "Undo".
  - The link to the vat covers the rest of the card; the chip and its button are beside it, not inside it.
- Lot page:
  - Header with status chip, then **"To consider now"**: the advice, with its level, dose, legal limit, sources and a button to record it. Behind the "experimental" label.
  - **"SO₂ added"**, after the additions: the sum against the limit, and the hint that applies now.
  - **"About this vat"**: the details the advice uses (volume, grape health, temperature control) can be corrected here.
  - Once started, the date and time of the observed start, or "not recorded". A dialog corrects or removes it.
  - Curve: must weight on the left axis, in the lot's unit, temperature on the right, additions as markers, a line on the observed start, the "normal fermentation" band shaded behind the readings. Chart.js via `components/ui/chart-wrapper.tsx`, with must weight in the upper part of the chart and temperature below it, so the two shaded ranges never overlap.
  - "Add reading" dialog: date/time (defaults to now), must weight in the lot's unit (negative allowed; density typed as 1.090 or 1090), temperature, optional pH, optional sugar test (g/L). Big numeric inputs for wet hands.
  - "New addition" dialog: kind, product, dose (g/hL; % of volume for a pied de cuve).
  - Readings and additions can be edited (same dialogs, filled in) and deleted.
  - Later: season summary card, with the "experimental" label used for coverage.
- All new strings in `locales/en.json`, `locales/it.json` and `locales/fr.json`.

### Testing

- Unit: the normal band for each colour × mode (start delay, days to dry, the fastest curve never above the slowest), and every curve check on synthetic series (normal inoculated, slow spontaneous start with identical first readings, plateau at 5 °Babo, plateau at −0.5 °Babo, finished at −1.5 °Babo, two readings an hour apart, red at 33 °C).
- Unit: the wait for the start (each mode just before and after its window, with one reading or none, next to a cold vat), a start shown by a drop, and a recorded start (just after the tap, flat readings before and after 48 h or 96 h, no reading since).
- Unit: unit conversions (known pairs, below-zero values), and the same fermentation typed in each of the four units giving the same statuses.
- Integration: the first `FLOWERING` observation comes from the grower's own and shared vineyard parcels only.
- Integration: an addition from level 2 makes the lot organic for good, also after it is edited or deleted; it is refused without the opt-in, and a refused addition changes nothing. Any yeast makes the lot organic without the opt-in, also when an addition is edited into yeast or the lot is created with it.
- Integration: server actions reject creating, editing or deleting readings and additions on another user's lot; creating a lot with only Q1–Q7 works, and the conditional questions (e.g. Q11 for a lot that is not a pied de cuve) are rejected or ignored; the unit cannot change once the lot has readings. Recording, correcting and removing the start: refused on another user's lot, in the future or before the filling day; a second tap keeps the first start.
- Unit: SO₂ sum of additions, the warning from 80 % of the limit; the end-of-fermentation dose never exceeding the limit.
- Unit: the aeration hint at 50 g/L fermented, not before, not past half, not after an aeration; both hints due at once give one card.
- Unit: the advice ladder never returns level 2 for a biodynamic lot unless opted in; a "Not started" lot offers it at once; a stuck lot too, whatever its sugar.
- E2e: create a lot, see it wait, start it from the card without leaving the list, undo, correct the date on the lot page; a failed save goes back to waiting.
- E2e: create a lot (spontaneous and biodynamic by default), add readings, see the curve inside the normal band and a level 1 advice, give the missing volume and record yeast hulls from the advice; opt in to non-biodynamic options after the warning, hide them, opt in again and record one: the lot becomes organic.

## Rollout plan

**v1 — plot the fermentation and advise when to add substances**

| Phase | Scope | Ships to users? |
| --- | --- | --- |
| PR 1 | Models + migration, Zod schemas, actions; lot creation (Q1–Q7, optional details), choice of unit and conversions; add, edit and delete readings and additions; list page and lot page with a table of readings; reached from the Cantina menu (PR #113) | Yes — usable as a digital fermentation sheet |
| PR 2 | Curve (must weight + temperature, additions as markers), the "normal fermentation" band by colour and mode, curve checks and status chip, behind the "experimental" label | Yes |
| Start from the card | Filling date instead of a start date at creation; "Waiting to start" and "Fermenting"; the start recorded from the card, with undo, and corrected on the lot page; the start on the curve | Yes |
| PR 3 | Advice on when to add substances: level 1 (pied de cuve reminder, argon at crush, aeration at 50 g/L, yeast hulls at ⅓, temperature, no SO₂ during fermentation, SO₂ at the end within the limit), level 2 with the opt-in and certification warning | Yes |

PR 1, PR 2 and the start from the card before the next vintage starts; PR 3, whose advice depends on whether a vat has started, tuned on that vintage's real curves.

**Later (not planned yet), roughly in this order**

- Season summary: Botrytis and Sour rot in the disease catalogue (D15), rain, diseases, sulfur and copper before harvest, risk lines feeding the advice ladder.
- SO₂ analyses: free and total SO₂, molecular SO₂, dose helper.
- Off-dry and sweet wines (target style, their SO₂ limits).
- Water balance: ET₀ in weather history, editable soil reserve per parcel (default 150 mm), water-stress line (nice to have).
- Vat details: skin maceration, whole bunches, cap management and vat material, once a reminder or advice uses them.
- Parcel ↔ lot link, malolactic fermentation, connected probes, must turbidity.

## Open questions and risks

- [x] Pied de cuve reminder: tied to the harvest, estimated at about 100 days after flowering (product owner; D14).
- [x] Escalation triggers between levels ("Stopped" and "Not started", as soon as they show): agreed as proposals, tuned on real curves after the first vintage.
- [x] Start windows (48 h / 72 h / 120 h) and the "slowing" ratio: kept as proposals for now, tuned on real curves from the first vintage before turning warnings red.
- [x] Normal band: AWRI's "optimal fermentation" shape between a fastest and a slowest duration (see "Normal fermentation band"), tuned on the first vintage's curves.
- [x] Navigation: settled by the [Cantina v1 design](https://claude.ai/artifact/YV444cNjYQzUj3fcFFvjpu) — Cantina is a section of Agricolala with its own bottom navigation, reached from the section menu in the header (see UX).
- [x] Spontaneous start window: 5 days (120 h), as in the design (product owner, 7 Dec 2026). In López et al. 2000 a fermentation that went on to finish normally started only around day 4 at 18 °C, so a shorter window could warn about a healthy vat. UC Davis reports healthy starts after 7–10 days or more, so some healthy vats will still get the warning: it says "consider", and the organic options stay behind the opt-in on a biodynamic lot.

- **Risk — false precision:** fermentation advice is guidance; wording says "consider", products are never prescribed, and doses always quote the legal limit.
- **Later — water balance:** Kc of the vine by stage (FAO-56 or an IFV table?) is still unsourced; the soil reserve is settled (one editable number per parcel, default 150 mm).
- **Risk — data gaps:** growers read once a day or skip days; checks must work on uneven intervals (per-day rates, not per-reading).
- **Risk — temperature correction:** a hydrometer read away from its calibration temperature is off; v1 trusts the typed value and says so in a hint.

## Sources

Pages opened for this doc (as of 25 Oct 2026):

1. [cpelican/agricolala#99 — We would like to be able to conduct the fermentation from agricolala](https://github.com/cpelican/agricolala/issues/99)
2. [Pisciotta (2018) — La determinazione del contenuto zuccherino delle uve e dei mosti, Rivista di Agraria](https://www.rivistadiagraria.org/articoli/anno-2018/la-determinazione-del-contenuto-zuccherino-delle-uve-dei-mosti/)
3. [Wikipedia (de) — Klosterneuburger Mostwaage](https://de.wikipedia.org/wiki/Klosterneuburger_Mostwaage)
4. [BNIC (2024) — Suivi de la fermentation alcoolique (fiche)](https://ugvc.fr/wp-content/uploads/2025/09/20240919_suivi_fermentation_alcoolique.pdf)
5. [AWRI (2013) — Timely reminder about slow, sluggish and stuck fermentations](https://www.awri.com.au/?p=8380)
6. [Osborne (2018, reviewed 2024) — Yeast nutrients and "stuck fermentations", Oregon State University Extension EM 9619](https://extension.oregonstate.edu/catalog/em-9619-yeast-nutrients-stuck-fermentations)
7. [AWRI — What are the impacts of elemental sulfur residues on fermentation?](https://www.awri.com.au/?p=976)
8. [Duncan & Divol (2022) — The role of thiamine in sluggish fermentations, Wineland](https://www.wineland.co.za/role-of-thiamine-in-sluggish-fermentations/)
9. [Aleid-Germanier, Verdenal, Zufferey, Viret (2026) — Maturité et teneur en azote des moûts de Chasselas, Pinot noir et Gamay, *Agrarforschung Schweiz* 17:140–149, doi:10.34776/afs17-140](https://www.agrarforschungschweiz.ch/wp-content/uploads/2026/05/140-149_Verdenal_Production_vegetale_FR.pdf) ([English summary](https://www.agrarforschungschweiz.ch/en/2026/05/nitrogen-nutrition-begins-in-the-vineyard/))
10. [IFV Occitanie — Mesure du potentiel hydrique foliaire de base](https://www.vignevin-occitanie.com/fiches-pratiques/mesure-du-potentiel-hydrique-foliaire-de-base/)
11. [IFV Occitanie — Estimation de l'état hydrique de la vigne](https://www.vignevin-occitanie.com/fiches-pratiques/estimation-de-letat-hydrique-de-la-vigne/)
12. [Réussir Vigne (2017) — La réserve utile pour anticiper le stress hydrique](https://www.reussir.fr/vigne/la-reserve-utile-pour-anticiper-le-stress-hydrique)
13. [Open-Meteo — Forecast API documentation (daily `et0_fao_evapotranspiration`, `precipitation_sum`)](https://open-meteo.com/en/docs)
14. [R ClimClass — RDI: Riou's drought index](https://search.r-project.org/CRAN/refmans/ClimClass/html/RDI.html)
15. [Deloire, Carbonneau, Wang, Ojeda (2004) — Vine and water: a short review, *OENO One* 38(1):1–13 (AGRIS record; abstract only)](https://agris.fao.org/search/en/records/65dee3a50f3e94b9e5d25f6b)

16. [Biodynamic Federation – Demeter International — International Demeter Biodynamic Standard for 2026 (as of Sept 2025), §3.3 table 1 and §7.12 Wine and sparkling wine](https://demeter.net/wp-content/uploads/2025/11/2026_Int_Dem_bio_Standard_eng.pdf); earlier read: [standard for 2022](https://demeter.net/wp-content/uploads/2022/01/20211013_BFDI_Standard_for2022_englVersion_final.pdf)
17. [Ceres (4 May 2022) — Brief information: production of organic wine, Reg. (EU) 2018/848](https://www.ceres-cert.de/docs/transfer/3-2-737_EN.pdf)
18. [OIV-OENO 631-2020 — Review of practices for the reduction of SO₂ doses used in winemaking](https://www.oiv.int/public/medias/7593/oiv-oeno-631-2020-en.pdf)
19. [Sollazzo (2014) — I solfiti in enologia, Rivista di Agraria](https://www.rivistadiagraria.org/articoli/anno-2015/i-solfiti-in-enologia/)
20. [Réussir Vigne (15 Apr 2025) — Sulfitage : vaut-il mieux apporter de petites doses de SO₂ régulièrement ou des doses plus importantes ?](https://www.reussir.fr/vigne/sulfitage-vaut-il-mieux-apporter-de-petites-doses-de-so2-regulierement-ou-des-doses-plus)
21. [Réussir Vigne (31 Mar 2016) — Comment réduire les doses de SO₂](https://www.reussir.fr/vigne/comment-reduire-les-doses-de-so2)
22. [Crowe — Protecting your wine from oxygen during racking, Winemaker Magazine](https://winemakermag.com/wine-wizard/protecting-your-wine-from-oxygen-during-racking)
23. [Theron (1 Apr 2020) — The conversion of sugar to alcohol, Wineland](https://wineland.co.za/the-conversion-of-sugar-to-alcohol)
24. [Winegrowers Supplies — Temperatures for fermentation and storage](https://winegrowers.info/wine-making/temperatures.htm)
25. [López, Santamaría, Epifanio, Garijo, Gutiérrez (2000) — Yeast hulls: effect on spontaneous fermentation in different vinification conditions, *J. Int. Sci. Vigne Vin* (now *OENO One*) 34(3):131–135](https://oeno-one.eu/article/view/1002) (full text supplied by the product owner, read 7 Dec 2026)
26. [AWRI — Fermentation calculator (optimal, delayed, slow and stuck curves)](https://www.awri.com.au/industry_support/winemaking_resources/wine_fermentation/fermentation_calculator/) (opened 7 Dec 2026)
27. [UC Davis Viticulture and Enology — Problem Fermentations](https://wine.ucdavis.edu/industry-info/enology/fermentation-management-guides/wine-fermentation/problem-fermentations) (opened 7 Dec 2026)
28. [OIV — International Code of Oenological Practices, II.2.1.1 Oxygenation](https://www.oiv.int/node/2225/download/pdf) (opened 7 Dec 2026)
29. [Rosenfeld, Beauvoit, Blondin, Salmon (2003) — Oxygen consumption by anaerobic *Saccharomyces cerevisiae* under enological conditions: effect on fermentation kinetics, *Applied and Environmental Microbiology*](https://pmc.ncbi.nlm.nih.gov/articles/PMC152411/) (opened 7 Dec 2026)
30. [Parpinello, Ricci, Folegatti, Patrignani, Lanciotti, Versari (2020) — Unraveling the potential of cryotolerant *Saccharomyces eubayanus* in Chardonnay white wine production, *LWT* 134:110183 (accepted manuscript)](https://cris.unibo.it/bitstream/11585/794538/1/pre%20proof.pdf) (opened 8 Dec 2026)

Abstract only (full text unreachable):

- [Börlin et al. (2020) — The "pied de cuve" as an… (full title not seen), *OENO One* 54(3):435–442, doi:10.20870/oeno-one.2020.54.3.3105](https://esploro.umontpellier.fr/esploro/outputs/journalArticle/The-pied-de-cuve-as-an/9941583409311)

Found through search, summary only (not opened in full):

- [Brewer's Friend — Brix converter](https://www.brewersfriend.com/brix-converter) (Brix → density formula)
- [IFV — Fiche phénologie, floraison](https://vignevin.github.io/methodo/fiche_pheno_flo.docx) (harvest 90–100 days after mid-flowering)
- [Ministère de la Transition écologique — Impacts du changement climatique : agriculture et forêt](https://www.ecologie.gouv.fr/politiques-publiques/impacts-du-changement-climatique-agriculture-foret) (flowering → harvest gap)
- [Michigan State University — Late-season fungicide sprays in grapes and potential effects on fermentation](https://www.canr.msu.edu/news/late_season_fungicide_sprays_in_grapes_and_potential_effects_on_fermentatio)
- [Virginia Tech — Vintner's Corner (Botrytis, laccase)](https://enology.fst.vt.edu/VC/NOVDEC96.html)
- [Réussir Vigne — Des densimètres connectés pour maîtriser la fermentation alcoolique](https://www.reussir.fr/vigne/des-densimetres-connectes-pour-maitriser-la-fermentation-alcoolique-avec-precision)
- [Wine Making Talk — How many grams of sugar equal 1 % alcohol?](https://www.winemakingtalk.com/threads/how-many-grams-of-sugar-equal-1-alcohol.33077/latest) (forum)
- [La Passion du Vin — Titre volumique](https://www.lapassionduvin.com/de-la-terre-au-verre/5858-titre-volumique) (forum)
- [iDealwine — La vinification des vins blancs](https://www.idealwine.net/la-vinification-des-vins-blancs-methodes-et-consequences/)
- [Pradorey — Wine fermentation](https://pradorey.es/en/?p=165787)
- [Vinetur (2023) — Tipos de fermentación: cómo es el proceso en el vino](https://www.vinetur.com/2023040572846/tipos-de-fermentacion-como-es-el-proceso-en-el-vino.html)
- [Mettler Toledo — Density of wine during fermentation](https://www.mt.com/ch/it/home/library/applications/lab-analytical-instruments/density-of-wine-during-fermentation.html)
- [Isolation and identification of indigenous wine yeasts and their use in alcoholic fermentation (PMC7709452)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7709452/)
- [Capece et al. — AIVV proceedings on indigenous yeasts](https://www.aivv.it/download/atti/p064_1601_0050_capece.pdf)
- [Agri-Réseau — fermentation spontanée (Document 99994)](https://www.agrireseau.net/documents/Document_99994.pdf)
- [Sicavac (2018) — Nutrition azotée des levures](https://www.vins-centre-loire.com/files/Nutrition_azotee_des_levures_Sicavac-2018.pdf)
- [UGVC / BNIC (2024) — Fiche technique pratique levurage](https://ugvc.fr/wp-content/uploads/2025/09/20240910_fiche_technique_pratique_levurage_vf.pdf)
- [Lallemand — Fermaid K](https://www.lallemandwine.com/en/north-america/products/catalogue/nutrients-protectors/2/fermaid-k/)
- [Enartis — Best practices for managing yeast nutrition](https://www.enartis.com/wp-content/uploads/2020/06/Best-Practices-for-Managing-Yeast-Nutrition.pdf)
- [AEB — yeast cell walls technical data sheet](https://aeb-group.com/getTds/2739)
- [MeteoWeb (2014) — Vendemmia 2014, rischio botrite](https://www.meteoweb.eu/2014/08/domani-inizia-vendemmia-2014-ce-rischio-botrite-causa-clima-pazzo-questestate/310494/)
- [L'Adige — Troppe piogge per l'uva](https://www.ladige.it/montagna/troppe-piogge-per-luva-produzione-in-calo-del-25-oyhvrjo1)
- [Comune di Arezzo (2026) — Bollettino vite integrato e biologico](https://comune.arezzo.it/sites/default/files/2026-07/bollettino%20arezzo%20vite%20integrato%20e%20biologico%200702.pdf)

- [Air Products — Gases in oenology](https://www.airproducts.com.hk/-/media/files/en/332/332-14-030-en-gases-in-oenology.pdf) (commercial)
- [Messer — Gas, the good spirit of wine](https://newsroom.messergroup.com/gas--the-good-spirit-of-wine/) (commercial)
- [Winemaker Magazine — Calculate molecular SO₂](https://winemakermag.com/wine-wizard/calculate-molecular-so2)
- [Réussir Vigne (Bioteau, 6 Mar 2006) — Le débourbage améliore le fruité des rosés](https://www.reussir.fr/vigne/le-debourbage-ameliore-le-fruite-des-roses) (opened; quality targets, not fermentation kinetics)
- [Wine with Seth — Punch down (pigeage)](https://www.winewithseth.com/winewiki/punch-down-pigeage/) (opened)
- [Grape solids: composition and impact on alcoholic fermentation (AGRIS record)](https://agris.fao.org/search/fr/records/68516bca53e52c13fc7676b2)
- [CRAAQ — Départ en fermentation](https://www.craaq.qc.ca/documents/files/evig1701/DEPART_EN_FERMENTATION.pdf)
- [White wine vinification and pellicular macerations: bibliometric and bibliographic review (EBSCO record)](https://www.ebsco.com/articles/nutrition-and-dietetics/f7e09c4f-6ad7-5142-91f6-52cc2d5e084f/white-wine-vinification-and-an-expanded-insight-into-pellicular-macerations-bibliometric-and-bibliographic-review/)
- [Wine with Seth — Pied de cuve](https://www.winewithseth.com/winewiki/pied-de-cuve/)
- [Università di Palermo, FitForThem — pied de cuve research](https://fitforthem.unipa.it/subject:Pied%20de%20cuve)
- [Austrian Wine — Biodynamic viticulture](https://www.austrianwine.com/our-wine/environmental-consciousness-in-austrian-viticulture/biodynamic-viticulture)
- [Certipaq (2022) — Guide des pratiques de vinification en agriculture biologique](https://www.certipaq.com/wp-content/uploads/2023/04/BIO_Guide_Vinification_18072022.pdf) (opened; the Annex V tables are images and could not be read)
- [OENO One (2020) — drought, YAN and wine typicity (DOAJ record)](https://doaj.org/article/f652a09d31534973adbbaea0846bc8cd)
- [Agroscope — Fattori che influenzano la nutrizione azotata della vite](https://www.agroscope.admin.ch/dam/agroscope/fr/dokumente/aktuell/kurznews/2017/fattori-influenzano-nutrizione-azotata-vite.pdf.download.pdf/fattori-influenzano-nutrizione-azotata-vite.pdf)
- [DPIRD Western Australia — Monitoring vine water status, part 2](https://dpird-web.matrix.squiz.cloud/__data/assets/pdf_file/0006/1182183/Monitoring-vine-water-status-part-2.pdf)

Opened but not readable (binary PDF; reference only):

- [IFV — Itinéraire 18: Fermentations](https://www.vignevin.com/wp-content/uploads/2020/01/Itin18_Fermentations.pdf)
