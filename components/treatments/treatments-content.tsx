"use client";

import { TreatmentStatus } from "@prisma/client";
import { Plus } from "lucide-react";
import { LocaleLink } from "@/components/locale/locale-link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TreatmentCard } from "./treatment-card";
import { AddTreatmentButton } from "./add-treatment-button";
import {
	type ParcelWithTreatments,
	type TreatmentType,
} from "@/lib/data-fetcher";
import type { CurrentParcelStage } from "@/lib/phenology-observations";
import { useDiseases } from "@/contexts/cached-data-context";
import { useTranslations } from "@/contexts/translations-context";
import { EYEBROW } from "@/components/ui/typography";

interface TreatmentsContentProps {
	treatments: TreatmentType[];
	parcels: ParcelWithTreatments[];
	stages: CurrentParcelStage[];
	currentUserId: string;
}

export function TreatmentsContent({
	treatments,
	parcels,
	stages,
	currentUserId,
}: TreatmentsContentProps) {
	const diseases = useDiseases();
	const { t } = useTranslations();

	const upcomingTreatments = treatments.filter(
		(t) => t.status === TreatmentStatus.TODO,
	);
	const completedTreatments = treatments.filter(
		(t) => t.status === TreatmentStatus.DONE,
	);

	if (treatments.length === 0) {
		// A treatment is recorded on a parcel: without one, the first step is to draw it.
		return parcels.length === 0 ? (
			<EmptyState
				title={t("treatments.noTreatments")}
				description={t("treatments.noParcelsDescription")}
			>
				<Button asChild className="h-12 px-5 text-base [&_svg]:size-5">
					<LocaleLink href="/parcels">
						<Plus aria-hidden="true" />
						{t("treatments.addFirstParcel")}
					</LocaleLink>
				</Button>
			</EmptyState>
		) : (
			<EmptyState
				title={t("treatments.noTreatments")}
				description={t("treatments.noTreatmentsDescription")}
			>
				<AddTreatmentButton
					parcels={parcels}
					stages={stages}
					isFloating={false}
				/>
			</EmptyState>
		);
	}

	return (
		<div className="space-y-7 px-4 pt-3 pb-24">
			{upcomingTreatments.length > 0 && (
				<div>
					<h2 className={`m-0 mb-3 ${EYEBROW}`}>
						{upcomingTreatments.length} {t("treatments.upcoming")}
					</h2>
					<div className="space-y-3">
						{upcomingTreatments.map((treatment) => (
							<TreatmentCard
								key={treatment.id}
								parcelName={treatment.parcel.name}
								treatment={treatment}
								diseases={diseases}
								currentUserId={currentUserId}
							/>
						))}
					</div>
				</div>
			)}

			{completedTreatments.length > 0 && (
				<div>
					<h2 className={`m-0 mb-3 ${EYEBROW}`}>
						{completedTreatments.length} {t("treatments.completed")}
					</h2>
					<div className="space-y-3">
						{completedTreatments.map((treatment) => (
							<TreatmentCard
								parcelName={treatment.parcel.name}
								key={treatment.id}
								treatment={treatment}
								diseases={diseases}
								currentUserId={currentUserId}
							/>
						))}
					</div>
				</div>
			)}
			<AddTreatmentButton parcels={parcels} stages={stages} />
		</div>
	);
}
