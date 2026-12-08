import type { AdviceId } from "./advice-levels";

// Where each advice comes from (see design-docs/fermentation.md, "Sources").

interface Source {
	label: string;
	url: string;
}

const AWRI: Source = {
	label: "AWRI 2013",
	url: "https://www.awri.com.au/?p=8380",
};
const BNIC: Source = {
	label: "BNIC 2024",
	url: "https://ugvc.fr/wp-content/uploads/2025/09/20240919_suivi_fermentation_alcoolique.pdf",
};
export const DEMETER: Source = {
	label: "Demeter 2026",
	url: "https://demeter.net/wp-content/uploads/2025/11/2026_Int_Dem_bio_Standard_eng.pdf",
};
export const EU_ORGANIC: Source = {
	label: "Ceres 2022 (EU 2018/848)",
	url: "https://www.ceres-cert.de/docs/transfer/3-2-737_EN.pdf",
};
export const OIV_SO2: Source = {
	label: "OIV 631-2020",
	url: "https://www.oiv.int/public/medias/7593/oiv-oeno-631-2020-en.pdf",
};
const OIV_OXYGEN: Source = {
	label: "OIV, II.2.1.1",
	url: "https://www.oiv.int/node/2225/download/pdf",
};
const REUSSIR_VIGNE: Source = {
	label: "Réussir Vigne 2025",
	url: "https://www.reussir.fr/vigne/sulfitage-vaut-il-mieux-apporter-de-petites-doses-de-so2-regulierement-ou-des-doses-plus",
};
const ROSENFELD: Source = {
	label: "Rosenfeld et al. 2003",
	url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC152411/",
};
const LOPEZ: Source = {
	label: "López et al. 2000",
	url: "https://oeno-one.eu/article/view/1002",
};
const OSBORNE: Source = {
	label: "Osborne 2018",
	url: "https://extension.oregonstate.edu/catalog/em-9619-yeast-nutrients-stuck-fermentations",
};
const AEB: Source = {
	label: "AEB",
	url: "https://aeb-group.com/getTds/2739",
};
const VINETUR: Source = {
	label: "Vinetur 2023",
	url: "https://www.vinetur.com/2023040572846/tipos-de-fermentacion-como-es-el-proceso-en-el-vino.html",
};
const UC_DAVIS: Source = {
	label: "UC Davis",
	url: "https://wine.ucdavis.edu/industry-info/enology/fermentation-management-guides/wine-fermentation/problem-fermentations",
};
const WINEMAKER_MAGAZINE: Source = {
	label: "Winemaker Magazine",
	url: "https://winemakermag.com/wine-wizard/protecting-your-wine-from-oxygen-during-racking",
};

const TEMPERATURE = [AWRI, VINETUR, DEMETER];
const HULLS = [LOPEZ, OSBORNE, AEB, DEMETER];
const AERATION = [OIV_OXYGEN, ROSENFELD];
const SO2_LIMIT = [OIV_SO2, DEMETER, EU_ORGANIC];

export const ADVICE_SOURCES: Record<AdviceId, Source[]> = {
	NEW_MUST_WEIGHT: [BNIC],
	NEW_TEMPERATURE: [BNIC],
	MEASURE: [BNIC],
	COOL: TEMPERATURE,
	HEAT: TEMPERATURE,
	SUGAR_TEST: [DEMETER],
	SUGAR_LEFT: [BNIC],
	RESTART_YEAST: [DEMETER, OIV_SO2],
	AERATION,
	YEAST_HULLS: HULLS,
	AERATION_AND_HULLS: [...AERATION, ...HULLS],
	CRUSH_ARGON: [OIV_SO2, DEMETER],
	END_SO2: [BNIC, REUSSIR_VIGNE, ...SO2_LIMIT],
	NO_MORE_SO2: SO2_LIMIT,
	SO2_DOSE_MISSING: SO2_LIMIT,
	END_ARGON: [OIV_SO2, WINEMAKER_MAGAZINE, DEMETER, EU_ORGANIC],
	ORGANIC_YEAST: [EU_ORGANIC, DEMETER, OIV_SO2],
	FRESH_LEES: [EU_ORGANIC, DEMETER, OIV_SO2],
};

export const CRUSH_SO2_SOURCES = [...SO2_LIMIT, REUSSIR_VIGNE, UC_DAVIS];

export const PIED_DE_CUVE_SOURCES: Source[] = [
	{
		label: "Börlin et al. 2020",
		url: "https://esploro.umontpellier.fr/esploro/outputs/journalArticle/The-pied-de-cuve-as-an/9941583409311",
	},
	{
		label: "Wine with Seth",
		url: "https://www.winewithseth.com/winewiki/pied-de-cuve/",
	},
	{
		label: "IFV",
		url: "https://vignevin.github.io/methodo/fiche_pheno_flo.docx",
	},
];
