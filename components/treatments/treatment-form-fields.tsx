"use client";

// The parts of the treatment form, in the style of the shared form fields.

import { ProductDoseUnit } from "@prisma/client";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { format, isValid, parse } from "date-fns";
import { Plus, X } from "lucide-react";
import React, { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { NumberField, TextField } from "@/components/ui/form-fields";
import { cn } from "@/lib/utils";
import { parseDecimal } from "@/lib/parse-number";

const SECTION_LABEL = "m-0 text-sm leading-5 font-semibold";
const SECTION_HINT = "m-0 text-xs leading-4 text-neutral-600";
const DAY_FORMAT = "yyyy-MM-dd";

/**
 * A row's dropdown is a combobox, which takes no name from what it shows: it is named by the
 * list's label and its own value ("Parcels, abcd"). The first row's also links it to the
 * list's errors, so the form can move focus to it.
 */
interface RowProps {
	id: string;
	"aria-labelledby": string;
	"aria-invalid"?: boolean;
	"aria-describedby"?: string;
}

/**
 * A list of dropdowns: one row per pick, and a button for one more. `children` gets the
 * props for each row's dropdown.
 */
export function PickList({
	label,
	hint,
	addLabel,
	onAdd,
	errors,
	children,
}: {
	label: string;
	hint?: string;
	addLabel: string;
	onAdd: () => void;
	errors: string[];
	children: (rowProps: (index: number) => RowProps) => React.ReactNode;
}) {
	const id = useId();
	const errorsId = `${id}-errors`;
	const hasErrors = errors.length > 0;

	return (
		<div role="group" aria-labelledby={id} className="flex flex-col gap-2">
			<div className="flex flex-col gap-0.5">
				<p id={id} className={SECTION_LABEL}>
					{label}
				</p>
				{hint ? <p className={SECTION_HINT}>{hint}</p> : null}
			</div>
			{children((index) => ({
				id: `${id}-row-${index}`,
				"aria-labelledby": `${id} ${id}-row-${index}`,
				...(index === 0 && {
					"aria-invalid": hasErrors,
					"aria-describedby": hasErrors ? errorsId : undefined,
				}),
			}))}
			<Button
				type="button"
				variant="ghost"
				onClick={onAdd}
				className="h-12 self-start px-2 text-base text-primary-700 hover:bg-primary-50 hover:text-primary-700"
			>
				<Plus aria-hidden="true" />
				{addLabel}
			</Button>
			{hasErrors && (
				// Read out with the first dropdown, which the form focuses. Without a row, the
				// form scrolls here.
				<div id={errorsId} data-form-error className="flex flex-col gap-1">
					{errors.map((error) => (
						<p key={error} className="m-0 text-sm text-destructive">
							{error}
						</p>
					))}
				</div>
			)}
		</div>
	);
}

export function RemoveButton({
	label,
	onClick,
}: {
	label: string;
	onClick: () => void;
}) {
	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			aria-label={label}
			onClick={onClick}
			className="size-13 flex-none"
		>
			<X aria-hidden="true" />
		</Button>
	);
}

/**
 * A number typed as text, so "7," can stand while the grower types "7,5". Shows the
 * typed text while it still reads as the value, else the value: a row removed above
 * moves another row's value here.
 */
export function DecimalField({
	value,
	onChange,
	...field
}: Omit<React.ComponentProps<typeof NumberField>, "value" | "onChange"> & {
	value: number;
	onChange: (value: number) => void;
}) {
	const [text, setText] = useState(value ? String(value) : "");
	const typed = parseDecimal(text) ?? 0;
	const shown = typed === value ? text : value ? String(value) : "";

	return (
		<NumberField
			{...field}
			value={shown}
			onChange={(next) => {
				setText(next);
				const parsed = parseDecimal(next) ?? 0;
				onChange(Number.isNaN(parsed) ? 0 : parsed);
			}}
		/>
	);
}

export function DoseUnitPicker({
	t,
	value,
	onChange,
}: {
	t: (key: string) => string;
	value: ProductDoseUnit;
	onChange: (unit: ProductDoseUnit) => void;
}) {
	// One unit among a few: a radio group, read out as "Unit" with each choice.
	return (
		<RadioGroupPrimitive.Root
			aria-label={t("treatments.unit")}
			orientation="horizontal"
			value={value}
			onValueChange={(picked) => {
				const unit = Object.values(ProductDoseUnit).find((u) => u === picked);
				if (unit) {
					onChange(unit);
				}
			}}
			className="flex gap-1"
		>
			{Object.values(ProductDoseUnit).map((unit) => (
				<RadioGroupPrimitive.Item
					key={unit}
					value={unit}
					className={cn(
						"h-12 min-w-12 rounded-md border border-input px-2 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
						"data-[state=checked]:border-primary data-[state=checked]:bg-primary-50 data-[state=checked]:text-primary-700 data-[state=checked]:ring-1 data-[state=checked]:ring-primary",
					)}
				>
					{t(`substances.units.${unit}`)}
				</RadioGroupPrimitive.Item>
			))}
		</RadioGroupPrimitive.Root>
	);
}

/**
 * The date as typed: a half-typed date stays on screen instead of jumping back, and
 * counts as no date, so the form refuses it instead of saving the last full one.
 */
export function AppliedDateField({
	t,
	value,
	onChange,
	errors,
}: {
	t: (key: string) => string;
	value: Date | null;
	onChange: (value: Date | null) => void;
	errors: string[];
}) {
	const [text, setText] = useState(value ? format(value, DAY_FORMAT) : "");

	return (
		<TextField
			type="date"
			label={t("treatments.applicationDate")}
			max={format(new Date(), DAY_FORMAT)}
			value={text}
			onChange={(next) => {
				setText(next);
				const day = parse(next, DAY_FORMAT, new Date());
				onChange(isValid(day) ? day : null);
			}}
			error={errors[0]}
		/>
	);
}
