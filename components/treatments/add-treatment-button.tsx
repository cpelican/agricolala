"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FloatingAddButton } from "@/components/ui/floating-add-button";
import { AddTreatmentDialog } from "./add-treatment-dialog";
import {
	useDiseases,
	useProducts,
	useSubstances,
	useCompositions,
} from "@/contexts/cached-data-context";
import { type ParcelWithTreatments } from "@/lib/data-fetcher";
import type { CurrentParcelStage } from "@/lib/phenology-observations";
import { useTranslations } from "@/contexts/translations-context";

/** A labelled button on an empty list, the round + button otherwise. */
export const AddTreatmentButton = ({
	parcelId,
	parcels,
	stages,
	isFloating = true,
}: {
	parcelId?: string;
	parcels: ParcelWithTreatments[];
	stages: CurrentParcelStage[];
	isFloating?: boolean;
}) => {
	const [isAddTreatmentOpen, setIsAddTreatmentOpen] = useState(false);
	const diseases = useDiseases();
	const products = useProducts();
	const substances = useSubstances();
	const compositions = useCompositions();
	const { t } = useTranslations();
	return (
		<>
			{isFloating ? (
				<FloatingAddButton
					label={t("treatments.addTreatment")}
					onClick={() => setIsAddTreatmentOpen(true)}
				/>
			) : (
				<Button
					onClick={() => setIsAddTreatmentOpen(true)}
					className="h-12 px-5 text-base [&_svg]:size-5"
				>
					<Plus aria-hidden="true" />
					{t("treatments.addTreatment")}
				</Button>
			)}
			<AddTreatmentDialog
				open={isAddTreatmentOpen}
				onOpenChange={setIsAddTreatmentOpen}
				parcelId={parcelId}
				diseases={diseases}
				products={products}
				parcels={parcels}
				substances={substances}
				compositions={compositions}
				stages={stages}
			/>
		</>
	);
};
