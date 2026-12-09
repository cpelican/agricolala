"use client";

// The parts of the treatment form, in the style of the shared form fields.

import { ProductDoseUnit } from "@prisma/client";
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

export function FieldErrors({ errors }: { errors: string[] }) {
	return errors.map((error) => (
		<p key={error} role="alert" className="m-0 text-sm text-destructive">
			{error}
		</p>
	));
}

/** A list of dropdowns: one row per pick, and a button for one more. */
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
	children: React.ReactNode;
}) {
	const id = useId();

	return (
		<div role="group" aria-labelledby={id} className="flex flex-col gap-2">
			<div className="flex flex-col gap-0.5">
				<p id={id} className={SECTION_LABEL}>
					{label}
				</p>
				{hint ? <p className={SECTION_HINT}>{hint}</p> : null}
			</div>
			{children}
			<Button
				type="button"
				variant="ghost"
				onClick={onAdd}
				className="h-10 self-start px-2 text-base text-primary-700 hover:bg-primary-50 hover:text-primary-700"
			>
				<Plus aria-hidden="true" />
				{addLabel}
			</Button>
			<FieldErrors errors={errors} />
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
	return (
		<span className="flex gap-1">
			{Object.values(ProductDoseUnit).map((unit) => (
				<button
					key={unit}
					type="button"
					aria-pressed={unit === value}
					onClick={() => onChange(unit)}
					className={cn(
						"h-9 min-w-11 rounded-md border border-input px-2 text-sm font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
						unit === value &&
							"border-primary bg-primary-50 text-primary-700 ring-1 ring-primary",
					)}
				>
					{t(`substances.units.${unit}`)}
				</button>
			))}
		</span>
	);
}

/** The date as typed: a half-typed date stays on screen instead of jumping back. */
export function AppliedDateField({
	t,
	value,
	onChange,
	errors,
}: {
	t: (key: string) => string;
	value: Date;
	onChange: (value: Date) => void;
	errors: string[];
}) {
	const [text, setText] = useState(format(value, DAY_FORMAT));

	return (
		<TextField
			type="date"
			label={t("treatments.applicationDate")}
			max={format(new Date(), DAY_FORMAT)}
			value={text}
			onChange={(next) => {
				setText(next);
				const day = parse(next, DAY_FORMAT, new Date());
				if (isValid(day)) {
					onChange(day);
				}
			}}
			error={errors[0]}
		/>
	);
}
