"use client";

import type { MustWeightUnit } from "@prisma/client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FloatingAddButton } from "@/components/ui/floating-add-button";
import { useTranslations } from "@/contexts/translations-context";
import { NewVatDialog } from "./new-vat-dialog";

/** A labelled button on the empty list, the round + button once there are vats. */
export function NewVatButton({
	defaultUnit,
	isFloating,
}: {
	defaultUnit: MustWeightUnit;
	isFloating: boolean;
}) {
	const { newVat } = useTranslations().translations.cantinanana;
	const [isOpen, setIsOpen] = useState(false);

	return (
		<>
			{isFloating ? (
				<FloatingAddButton
					label={newVat.title}
					onClick={() => setIsOpen(true)}
				/>
			) : (
				<Button
					onClick={() => setIsOpen(true)}
					className="h-12 px-5 text-base [&_svg]:size-5"
				>
					<Plus aria-hidden="true" />
					{newVat.title}
				</Button>
			)}
			{isOpen && (
				<NewVatDialog
					defaultUnit={defaultUnit}
					onClose={() => setIsOpen(false)}
				/>
			)}
		</>
	);
}
