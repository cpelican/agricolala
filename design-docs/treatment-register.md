# Design doc — Issue #134: the official treatment register

Source: [cpelican/agricolala#134](https://github.com/cpelican/agricolala/issues/134). Research done on 11 Dec 2026. Points marked **(to verify)** come from secondary sources only (farm unions, chambers of agriculture, software vendors), because the official texts (EUR-Lex, Légifrance, SIAN, AGEA) could not be read from here.

## Summary

- **The rules change in 2027.** From **1 January 2027** an EU rule (Implementing Regulation (EU) 2023/564) requires every professional user of plant protection products to keep the register **electronically, in a machine-readable format** (CSV, XLSX, XML, JSON). A paper notebook, a scan or a **PDF no longer counts as the register**. 2026 was a transition year (amending Regulation (EU) 2025/2203), during which both Italy and France still accept paper.
- **Italy has digitised it.** The *Quaderno di campagna dell'agricoltore* (QdCA) lives in the farm's *fascicolo aziendale* on **SIAN** (AGEA). A grower fills it in on the SIAN web app, has their CAA (farmers' union office) fill it in, or sends it from farm software through AGEA's interoperability service.
- **France has not.** There is no state platform. The grower keeps a machine-readable file and shows it during an inspection.
- **Plugging into SIAN is not easy.** AGEA publishes no public API documentation, and access goes through an agreement with AGEA or a CAA. It is not worth doing before there is real demand.
- **The easy, useful path:** make Agricolala's records **complete** (registration number, target, operator, area, crop code), and export them as a **machine-readable register file** (XLSX + CSV, one row per product application, fixed columns). That file *is* the legal register in France. In Italy the grower or their CAA uses it to fill the QdCA in SIAN (by hand or by import, if SIAN accepts a file). Keep a **printable PDF** as a convenience, never as the register.
- **Registration numbers can be looked up.** Both ministries publish their product databases as weekly open data (Italy: Ministry of Health; France: Anses E-Phy). Load them, and let the grower pick their product from the list instead of typing the number.

This changes the issue's proposal: the main output is a **machine-readable register (Excel/CSV)**, and the PDF becomes secondary.

## Relevant files

| Area | File | Why it matters |
| --- | --- | --- |
| Data model | [prisma/schema.prisma](../prisma/schema.prisma) | `Treatment` (`appliedDate`, `diseaseIds`, `waterDose`, `userId`), `ProductApplication.dose` (grams), `Product` (no registration number), `Parcel.areaM2`, `ParcelMember` |
| Current export | [lib/excel-export.ts](../lib/excel-export.ts), [lib/excel-export.test.ts](../lib/excel-export.test.ts), [lib/actions-export.ts](../lib/actions-export.ts) | Working-sheet export (English only); the register export sits next to it and reuses its data loading |
| Export button | [app/[lang]/(app)/treatments/page.tsx](../app/%5Blang%5D/%28app%29/treatments/page.tsx) | Where "Export" lives today |
| Treatment form | [components/treatments/add-treatment-dialog.tsx](../components/treatments/add-treatment-dialog.tsx) | Sends `appliedDate` as a date only (`yyyy-MM-dd`); place to add operator and treated area |
| Stage | [lib/phenology.ts](../lib/phenology.ts) | `PHENOLOGY_STAGE_BBCH`, `getStageAt`: BBCH already derived per treatment |
| Seed | [prisma/seed.ts](../prisma/seed.ts) | Catalogue products (Pasta Caffaro, Tiovit, OxyFlow, orange oil) that need a registration number |
| Data access | [lib/data-fetcher.ts](../lib/data-fetcher.ts) | `getTreatmentsForYear`, `getParcels` |
| Translations | [locales/en.json](../locales/en.json), [locales/it.json](../locales/it.json) | Column headers and warnings in the grower's language |
| Related | [#133](https://github.com/cpelican/agricolala/issues/133), [shared-parcels.md](shared-parcels.md) | Pre-harvest interval (late-spray check); who may export a shared parcel's treatments |

## Glossary

| Term | Meaning |
| --- | --- |
| Treatment register | The record a professional user must keep of every plant protection product applied. Italy: *quaderno di campagna* / *registro dei trattamenti*. France: *registre phytosanitaire*. |
| Plant protection product (PPP, *prodotto fitosanitario*, *produit phytopharmaceutique*) | A product authorised under Regulation (EC) 1107/2009 to protect plants (copper, sulfur, orange oil...). Fertilisers, *corroboranti* and biostimulants are not PPPs and do not belong in the PPP register. |
| Registration / authorisation number | The number under which a PPP is authorised. Italy: *numero di registrazione* (Ministry of Health), e.g. `002923` for Tiovit Jet. France: *numéro d'AMM*. |
| Machine-readable format | A structured file a computer can read field by field: CSV, XLSX, XML, JSON. Not a PDF, scan or photo. |
| SIAN | *Sistema Informativo Agricolo Nazionale*, Italy's agricultural information system, run by AGEA. |
| Fascicolo aziendale | The farm's file in SIAN: its parcels, crops and, since 2024, its field notebook. |
| QdCA | *Quaderno di Campagna dell'Agricoltore*: the digital field notebook in the fascicolo aziendale. |
| CAA | *Centro di Assistenza Agricola*: farmers' union offices (Coldiretti, CIA, Confagricoltura...) that manage the fascicolo for most growers. |
| PCG / LPIS / GSA | The geospatial parcel identification used for CAP aid. In Italy the parcel in the fascicolo (cadastral reference / PCG id). In France the PAC *îlot*. |
| EPPO code | Standard code of a crop or pest (grapevine: `VITVI`). Required for the crop in the EU register from 2026. |
| BBCH | Growth stage scale. Required when the product's label limits the use to some stages. |
| DAR / *intervallo di sicurezza* | Pre-harvest interval: days between the last application and the harvest. |
| Certiphyto / *patentino* | Certificate a person needs to buy and apply professional PPPs. |

## What the rules require

### EU baseline (every member state)

- **Regulation (EC) 1107/2009, Art. 67**: professional users keep records of the product's name, the time and dose of application, the area and the crop treated, for **at least 3 years**, and make them available to the authorities.
- **Implementing Regulation (EU) 2023/564** adds, from 1 Jan 2026, the content and the format:
  - the product's **authorisation number**;
  - the crop as an **EPPO code**;
  - the **BBCH stage** where the label restricts the use to some stages;
  - the treated **location** (parcel identification, linked to the CAP parcel where available) **(to verify)**;
  - records kept **electronically, machine-readable** (Art. 3). A record not first created electronically must be transferred within **30 days** of the use **(to verify: one source says by 31 January of the following year during a transition period)**.
- **Implementing Regulation (EU) 2025/2203** (31 Oct 2025) lets member states defer the electronic obligation to uses from **1 Jan 2027**. Both Italy and France used it.

The full Annex of 2023/564 could not be read here: check it on EUR-Lex before fixing the columns (step 1 of the rollout).

### Fields, and what Agricolala has

One row per product applied, per parcel, per date.

| Field | EU | IT (QdCA) | FR | In Agricolala? |
| --- | --- | --- | --- | --- |
| Grower / farm (name; FR: SIRET; IT: CUAA, the farm's tax code) | ✓ | ✓ | ✓ (SIRET) | User name only. **New**: farm name and ID on the user |
| Parcel and its official identification | ✓ | ✓ (fascicolo parcel) | ✓ (PAC îlot) | Parcel name. **New, optional**: official parcel reference |
| Crop, as EPPO code | ✓ | ✓ | ✓ | Implied (`CultureType.VINEYARD`). Map to `VITVI`, no field needed |
| Date of application | ✓ | ✓ | ✓ | `Treatment.appliedDate` |
| Start time | where relevant | (to verify) | where the label requires it | **No** (date only). Leave out at first |
| Product's commercial name | ✓ | ✓ | ✓ | `Product.name` |
| Authorisation / registration number | ✓ | ✓ | ✓ (AMM) | **No**. New `Product` field, filled from open data |
| Dose (per ha, with unit) | ✓ | ✓ | ✓ | Total grams stored; per ha derived from the area |
| Treated area (ha) or quantity | ✓ | ✓ | ✓ | `Parcel.areaM2`, whole parcel assumed. **New, optional**: treated area on the treatment |
| BBCH stage | where the label requires it | ✓ (phenology) | where required | Derived (`getStageAt`) |
| Target (disease or pest) | — | ✓ (*avversità*) | listed by chambers | `Treatment.diseaseIds`, not exported yet |
| Pre-harvest interval | — | ✓ (*intervallo di sicurezza*) | — | **No**, see #133 |
| Operator (and certificate number) | — | ✓ (operators) | — | **No**. `Treatment.userId` is who recorded it, not always who sprayed |
| Water volume | — | — | — | `Treatment.waterDose` (useful, not required) |
| Re-entry interval, tank rinsing, harvest date | — | — | complementary | Out of scope |

Italy's QdCA also records fertilisation, irrigation, machinery and growth stages. Only the PPP part is in scope here.

### Italy

- The QdCA became a **mandatory part of the fascicolo aziendale** (AGEA Coordinamento circular 21371 of 14 Mar 2024, operating instructions in circular 58 of 21 May 2024). Electronic use was first set for 1 Jan 2026 (AGEA circular 58500 of 22 Jul 2025), then moved to **1 Jan 2027** under 2025/2203. 2026 stayed voluntary **(to verify on agea.gov.it)**.
- Applies to all professional users. Sources mention no farm-size threshold.
- Three ways to fill it in:
  1. the **SIAN web app**, by the grower with their own login (SPID) **(to verify)**;
  2. by the **CAA**, which is how most small growers already handle their fascicolo;
  3. **interoperability**: farm software exchanges data with the fascicolo through AGEA's services (named "Agea Digital Transformation"; some regions go through their own paying agency, e.g. ARTEA in Tuscany, AVEPA in Veneto, AGREA in Emilia-Romagna).
- No public API documentation, data format or accreditation procedure was found. Commercial vendors (e.g. HUBFARM) announce SIAN integrations, which suggests an agreement-based process.

### France

- The register becomes **compulsorily digital and machine-readable on 1 Jan 2027** (arrêté of 24 Dec 2025, which moved the 2026 date) **(to verify on Légifrance)**.
- **No state platform**: the grower keeps the file and shows it when inspected. No file format or schema is imposed. Structured CSV, XML or spreadsheets are fine; paper, scans and free-form documents are not.
- Kept **5 years** according to vendors (the EU minimum is 3) **(to verify)**.
- The ministry states a paid professional software is not required. The Chambers' *Mes Parcelles* costs about €320 a year.

## Can we plug into the public systems?

| Option | Effort | What the grower gets | Verdict |
| --- | --- | --- | --- |
| **A. Machine-readable register export** (XLSX + CSV, fixed columns, translated) | Small: reuses the Excel export | France: the legal register itself. Italy: a complete file to copy into SIAN or hand to the CAA | **Do it first** |
| **B. Printable PDF** of the same rows | Small | Something to read, sign or give to an organic/Demeter certifier | Optional, secondary |
| **C. SIAN file import** (CSV/XML that SIAN or the CAA software imports) | Small once the format is known | No retyping in Italy | **Investigate**: ask a CAA and AGEA whether the QdCA app imports a file, and in what format |
| **D. AGEA interoperability (direct sync)** | Large: agreement with AGEA or a CAA, mapping to the fascicolo's parcels and AGEA's codes, auth per farm, upkeep | Records sent automatically | **Not now**: only if many Italian users ask for it, and after C |
| **E. French state API** | — | — | Does not exist |

Why A is enough to start with: from 2027 the law asks for *a* machine-readable record, not a specific app. Agricolala already records each treatment the day it happens, so with the missing fields added, its export meets the French rule, and for Italy it brings the data into the shape SIAN asks for.

## Registration numbers from open data

| Country | Dataset | Format, update, licence | What it has | What it lacks |
| --- | --- | --- | --- | --- |
| Italy | [Ministry of Health, *Prodotti fitosanitari*](https://www.dati.salute.gov.it/it/dataset/fitosanitari/) | CSV / XML / JSON, weekly, IODL 2.0 | `num_registrazione`, `denominazione_prodotto`, `ragione_sociale` (company), `sostanze_attive`, `stato_amministrativo`, dates of registration, expiry and revocation (17,754 products, about 2,700 authorised) | Crops, targets, doses, pre-harvest interval: these are only on the label |
| France | [Anses, E-Phy open data](https://www.data.gouv.fr/datasets/donnees-ouvertes-du-catalogue-e-phy-des-produits-phytopharmaceutiques-matieres-fertilisantes-et-supports-de-culture-adjuvants-produits-mixtes-et-melanges) | CSV (zip) / XML + XSD, weekly, Licence Ouverte 2.0 | AMM number, commercial names, substances, usages per crop and target with doses and conditions of use (about 15,000 products) | DAR is probably in the usage files **(to verify the columns)** |

What the Italian data shows about the current catalogue:

- Names are **ambiguous**: "Pasta Caffaro" has five entries (two authorised: `007053` *Pasta Caffaro NC* and `007055` *Pasta Caffaro Blu*), "Tiovit" three (`002923` Tiovit Jet, `017069` Tiovit L, `017963` Tiovit 800 L). The number cannot be guessed from the name: the grower must **pick the exact product**.
- **OxyFlow** is not in the list. It is probably not a PPP (a fertiliser or *corroborante*), so it should not appear in the PPP register.
- Products get **revoked**. Show the status, and warn when a treatment used a product that was no longer authorised on that date.

## Proposal

### Data

- `Product`
  - `registrationNumber String?` and `registrationCountry` (`IT` / `FR`): numbers are per country.
  - `isPlantProtectionProduct Boolean @default(true)`: rows for other products stay out of the register.
- A reference table `RegisteredProduct` (country, number, name, company, substances, status, expiry, revocation date), refreshed weekly from the open data by a cron, like the weather history. The grower links their `Product` to a row by searching by name.
- `User` (or a future `Farm`): farm name and ID (IT: CUAA; FR: SIRET) and country, printed at the top of the register.
- `Treatment`
  - `operatorName String?`, defaulting to the name of the user who recorded it (shared parcels: [shared-parcels.md](shared-parcels.md));
  - `treatedAreaM2 Float?`, defaulting to the parcel's area.
- `Parcel.officialRef String?`, optional: the fascicolo or PAC îlot reference.
- Pre-harvest interval: keep it with #133. In France it can come from E-Phy; in Italy it has to be typed from the label.

Schema changes go through `npx prisma migrate dev`.

### Export

- `lib/register-export.ts`: for a year, one row per `ProductApplication` of an applied treatment where the product is a PPP. Columns in a fixed order, headers in the grower's language, and a hidden first row of stable English keys (`date`, `parcel`, `parcel_ref`, `crop_eppo`, `bbch`, `product`, `registration_number`, `dose_per_ha`, `dose_unit`, `total_quantity`, `treated_area_ha`, `target`, `operator`) so a machine (SIAN import, an inspector's tool) reads the same column names in every language.
- Formats: **XLSX** (one sheet "Register") and **CSV** (UTF-8). Later a PDF of the same rows.
- Units: dose per ha in kg/ha or L/ha, from the stored grams, the product's density and the treated area.
- Crop: `VITVI` for vineyards. Target: disease names, and EPPO codes once checked (e.g. downy and powdery mildew).

### UX

- On the Treatments page, the existing "Export" opens the dialog with two choices: **"Treatment register"** (default) and **"Working sheet"** (today's export, translated).
- Before the download, a check lists what is missing, one line per issue with a link to fix it:
  - "3 treatments use *Pasta Caffaro*, which has no registration number" → product page, with the search in the official list;
  - "*Tiovit Jet* was revoked on 12/03/2026, before your treatment of 05/05/2026";
  - "No farm ID" → settings.
  The grower can still download. Missing cells are left empty, never filled with a guess.
- In the product list and the treatment form: the registration number next to the name, and a "Find in the official list" search when it is empty.

## Rollout

1. **Check the texts** (half a day): the Annex of 2023/564 on EUR-Lex, the 24 Dec 2025 arrêté on Légifrance, the latest AGEA circular. Ask a CAA whether the SIAN QdCA app imports a file, and in which format (option C).
2. **Registration numbers**: Italian open data import + product search + flag on `Product`. Fill the catalogue products.
3. **Missing treatment fields**: operator, treated area, farm ID, export of targets.
4. **Register export** (XLSX + CSV), Italy layout first (most users are in Italy), with the missing-data check.
5. **France**: E-Phy import (AMM, and DAR for #133), French headers.
6. **Option C**, if step 1 found an import format: a "SIAN file" export.
7. **PDF**, if certifiers ask for it.
8. **Option D**: revisit only on demand.

E2e: extend the treatments export spec to download the register and check its columns. Add a Vitest test for the dose per ha conversion (units and areas).

## Open questions

- Is the Italian QdCA filled only in SIAN, or is an electronic record kept by the grower (our export) also accepted at an inspection, with the CAA copying it into the fascicolo? The sources say the QdCA is part of the fascicolo, which suggests the former.
- Does the SIAN QdCA app import a file, and what is AGEA's procedure to become an interoperable software?
- Does the EU Annex require the start time of the application? If so, the treatment form needs a time.
- Should the register include all products (as some growers and certifiers expect), with non-PPPs in a separate section?
- Should the target list use EPPO codes, the app's disease names, or both?

## Sources

EU

- [Implementing Regulation (EU) 2023/564, consolidated text](https://eur-lex.europa.eu/eli/reg_impl/2023/564/2025-11-23) (not readable from here)
- [Implementing Regulation (EU) 2025/2203](https://eur-lex.europa.eu/eli/reg_impl/2025/2203/oj/eng) (not readable from here)
- [DAERA (Northern Ireland, applies the EU rule): new PPP record-keeping requirements](https://www.daera-ni.gov.uk/articles/new-requirements-plant-protection-product-ppp-record-keeping-professional-users): fields added in 2026, machine-readable formats, transfer by 1 Jan 2027, 3-year retention
- [Norwegian government EEA note on 2025/2203](https://www.regjeringen.no/no/sub/eos-notatbasen/notatene/2025/okt/plantevernmidler-endring-av-gjennomforingsforordning-eu-2023564-elektronisk-sproytejournal/id3192706/)

Italy

- [L'Informatore Agrario: guide to the digital QdCA](https://informatoreagrario.it/fisco/guida-allutilizzo-del-quaderno-di-campagna-digitale/)
- [Confagricoltura Siena: QdCA update](https://www.confagricolturasiena.it/2025/01/31/aggiornamento-sul-quaderno-di-campagna-qdca-digitale/)
- [COMISAG: QdCA obligation (AGEA circular 58500/2025)](https://comisag.it/it/circolari/quaderno-di-campagna-dell-agricoltore--obbligo-dal-1-gennaio-2026)
- [Olearia: QdCA 2027 guide and deferral](https://olearia.io/it/recursos/guias/cuaderno-digital-cue-2027-guia-completa) (vendor)
- [Ministry of Health open data: plant protection products](https://www.dati.salute.gov.it/it/dataset/fitosanitari/)

France

- [SMAG: digital plant protection register](https://smag.tech/blog/registre-phytosanitaire-numerique/) (vendor; arrêté of 24 Dec 2025, 1 Jan 2027)
- [Chambre d'agriculture Hautes-Pyrénées: preparing for the digital register](https://hapy.chambres-agriculture.fr/actualites-1/actualite/se-preparer-au-registre-phytosanitaire-numerique)
- [Anses E-Phy open data on data.gouv.fr](https://www.data.gouv.fr/datasets/donnees-ouvertes-du-catalogue-e-phy-des-produits-phytopharmaceutiques-matieres-fertilisantes-et-supports-de-culture-adjuvants-produits-mixtes-et-melanges)
- [EPPO Global Database: Vitis vinifera (VITVI)](https://gd.eppo.int/taxon/VITVI)
