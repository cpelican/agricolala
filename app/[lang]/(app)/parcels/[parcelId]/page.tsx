import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CultureType } from "@prisma/client";
import { requireAuth } from "@/lib/auth-utils";
import { ParcelMapWrapper } from "@/components/parcels/parcel-map-wrapper";
import {
	getCachedParcelSubstanceAggregations,
	getCachedSubstances,
	getParcelDetail,
	getStageByParcel,
	getDoneTreatmentDoses,
} from "@/lib/data-fetcher";
import { ParcelDetail } from "@/components/parcels/parcel-detail";
import { ParcelDetailSkeleton } from "@/components/parcels/parcel-detail-skeleton";
import { type Locale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";
import { Header } from "@/components/layout/header";
import { DeleteParcelButton } from "@/components/parcels/delete-parcel-button";
import { formatParcelAreaDisplay } from "@/lib/parcel-geometry";
import { SUBSTANCE_FALLBACK_COLOR } from "@/lib/substance-colors";
import { getMedianTreatmentDoseGPerHa } from "@/lib/copper-budget-pacing";
import { COPPER_SUBSTANCE_NAME } from "@/lib/coverage-helpers";

export type PageProps<T extends Record<string, string>> = {
	params: Promise<T>;
	searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ParcelPage({
	params,
}: PageProps<{ lang: Locale; parcelId: string }>) {
	const [{ parcelId, lang }, session] = await Promise.all([
		params,
		requireAuth(),
	]);
	// The layout shows the waiting screen, but a request can ask for the page alone.
	if (!session.user.isAuthorized) {
		return null;
	}
	const parcel = await getParcelDetail(parcelId, session.user.id);
	if (!parcel) {
		notFound();
	}

	const { parcels: dict } = tServer(lang);
	const cultureName = {
		[CultureType.VINEYARD]: dict.wineyard,
		[CultureType.PEACHES]: dict.peaches,
	} satisfies Record<CultureType, string>;
	const currentYear = new Date().getFullYear();
	const currentYearTreatments = parcel.treatments.filter((treatment) => {
		if (!treatment.appliedDate) return false;
		return new Date(treatment.appliedDate).getFullYear() === currentYear;
	});

	const [substanceData, substances, stages, doneTreatmentDoses] =
		await Promise.all([
			getCachedParcelSubstanceAggregations(parcelId, currentYear),
			getCachedSubstances(),
			getStageByParcel(session.user.id),
			getDoneTreatmentDoses(session.user.id),
		]);
	const currentStage =
		stages.find((stage) => stage.parcelId === parcel.id) ?? null;

	const now = new Date();
	const upcomingTreatments = currentYearTreatments.filter(
		(t) => !t.appliedDate || new Date(t.appliedDate) > now,
	);
	const pastTreatments = currentYearTreatments.filter(
		(t) => t.appliedDate && new Date(t.appliedDate) <= now,
	);

	const enrichedSubstanceData = substanceData.map((substance) => {
		const substanceMeta = substances.find((s) => s.name === substance.name);

		return {
			...substance,
			maxDosage: substanceMeta?.maxDosage || -1,
			color: substanceMeta?.color ?? SUBSTANCE_FALLBACK_COLOR,
		};
	});

	return (
		<>
			<Header
				title={`${parcel.name}`}
				subtitle={`${cultureName[parcel.type]}, ${formatParcelAreaDisplay(parcel)}`}
			>
				{/* Only the creator deletes a shared parcel (D3). */}
				{parcel.userId === session.user.id && (
					<DeleteParcelButton
						parcelId={parcel.id}
						parcelName={parcel.name}
						redirectTo={`/${lang}/parcels`}
					/>
				)}
			</Header>
			<Suspense fallback={<ParcelDetailSkeleton />}>
				<div className="space-y-6">
					<ParcelDetail
						parcel={parcel}
						upcomingTreatments={upcomingTreatments}
						pastTreatments={pastTreatments}
						substanceData={enrichedSubstanceData}
						currentStage={currentStage}
						currentUserId={session.user.id}
						copperPacing={{
							stage: currentStage?.stage ?? null,
							medianTreatmentDoseGPerHa: getMedianTreatmentDoseGPerHa(
								doneTreatmentDoses.filter(
									(treatment) => treatment.parcelId === parcel.id,
								),
								COPPER_SUBSTANCE_NAME,
							),
						}}
					/>
					<ParcelMapWrapper parcels={[parcel]} highlightParcelId={parcel.id} />
				</div>
			</Suspense>
		</>
	);
}
