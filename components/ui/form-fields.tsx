"use client";

import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { type KeyboardEvent, type ReactNode, useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslations } from "@/contexts/translations-context";
import { cn } from "@/lib/utils";

// Fields sized for a phone in the vineyard or the cellar, often with wet hands.

const FIELD_LABEL = "text-sm leading-5 font-semibold";
const FIELD_HINT = "m-0 text-xs leading-4 text-neutral-600";

function FieldLabel({
	id,
	label,
	isOptional,
}: {
	id: string;
	label: string;
	isOptional: boolean;
}) {
	const { common } = useTranslations().translations;

	return (
		<Label htmlFor={id} className={FIELD_LABEL}>
			{label}
			{isOptional && (
				<span className="font-normal text-neutral-600">
					{" "}
					({common.optional})
				</span>
			)}
		</Label>
	);
}

function FieldNotes({
	id,
	hint,
	error,
}: {
	id: string;
	hint?: string;
	error?: string | false;
}) {
	if (error) {
		return (
			// No role="alert": the form moves focus to the field, which reads this out.
			<p id={id} className="m-0 text-sm text-destructive">
				{error}
			</p>
		);
	}
	return hint ? (
		<p id={id} className={FIELD_HINT}>
			{hint}
		</p>
	) : null;
}

/** The notes' id, only when there are notes: a reference to nothing is an error for screen readers. */
const describedBy = (id: string, hint?: string, error?: string | false) =>
	hint || error ? id : undefined;

/**
 * Enter on the phone's keyboard: "next" moves to the next field, "done" closes the keyboard.
 * Either way it does not save the form, which a grower would do by mistake mid-form.
 */
function handleEnter(
	event: KeyboardEvent<HTMLInputElement>,
	enterKeyHint: "next" | "done",
) {
	if (event.key !== "Enter" || event.nativeEvent.isComposing) {
		return;
	}
	event.preventDefault();
	const input = event.currentTarget;
	if (enterKeyHint === "done") {
		input.blur();
		return;
	}
	const fields = [...(input.form?.elements ?? [])].filter(
		(element): element is HTMLInputElement =>
			element instanceof HTMLInputElement &&
			element.type !== "hidden" &&
			!element.disabled,
	);
	const next = fields[fields.indexOf(input) + 1];
	if (next) {
		next.focus();
	} else {
		input.blur();
	}
}

interface FieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	hint?: string;
	error?: string | false;
	isOptional?: boolean;
}

export function TextField({
	label,
	value,
	onChange,
	hint,
	error,
	isOptional = false,
	type = "text",
	...input
}: FieldProps & {
	type?: "text" | "date" | "datetime-local";
	placeholder?: string;
	max?: string;
	maxLength?: number;
}) {
	const id = useId();
	const notesId = `${id}-notes`;

	return (
		<div className="flex min-w-0 flex-col gap-2">
			<FieldLabel id={id} label={label} isOptional={isOptional} />
			<Input
				{...input}
				id={id}
				type={type}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				aria-invalid={!!error}
				aria-describedby={describedBy(notesId, hint, error)}
				autoComplete="off"
				className="h-13 min-w-0 appearance-none text-base md:text-base"
			/>
			<FieldNotes id={notesId} hint={hint} error={error} />
		</div>
	);
}

/**
 * A large number, typed with a decimal point or comma. Not type="number", which rejects one
 * of the two depending on the phone's language. With `canBeNegative`, a +/− key: the phones'
 * decimal keyboard often has no minus.
 */
export function NumberField({
	label,
	value,
	onChange,
	hint,
	error,
	suffix,
	isOptional = false,
	canBeNegative = false,
	enterKeyHint,
}: FieldProps & {
	/** The unit, or a control to pick it. */
	suffix?: ReactNode;
	canBeNegative?: boolean;
	/** Set it to keep Enter from saving the form. Without it, Enter saves. */
	enterKeyHint?: "next" | "done";
}) {
	const id = useId();
	const notesId = `${id}-notes`;
	const { common } = useTranslations().translations;

	return (
		<div className="flex min-w-0 flex-col gap-2">
			<FieldLabel id={id} label={label} isOptional={isOptional} />
			<div
				className={cn(
					"flex h-16 items-center rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring",
					error && "border-destructive",
				)}
			>
				{canBeNegative && (
					<button
						type="button"
						aria-label={common.changeSign}
						onClick={() =>
							onChange(/^[-−]/.test(value) ? value.slice(1) : `-${value}`)
						}
						className="h-full w-12 flex-none rounded-l-lg border-r border-input text-lg font-semibold text-primary-700 hover:bg-primary-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
					>
						+/−
					</button>
				)}
				<input
					id={id}
					type="text"
					inputMode="decimal"
					enterKeyHint={enterKeyHint}
					onKeyDown={
						enterKeyHint && ((event) => handleEnter(event, enterKeyHint))
					}
					autoComplete="off"
					value={value}
					onChange={(event) => onChange(event.target.value)}
					aria-invalid={!!error}
					aria-describedby={describedBy(notesId, hint, error)}
					className="h-full w-full min-w-0 flex-1 rounded-lg bg-transparent px-3 text-[28px] font-semibold tabular-nums outline-hidden"
				/>
				{suffix != null && (
					<span className="flex-none pr-3 text-sm text-neutral-600">
						{suffix}
					</span>
				)}
			</div>
			<FieldNotes id={notesId} hint={hint} error={error} />
		</div>
	);
}

interface Choice<Value extends string> {
	value: Value;
	label: string;
	description?: string;
	icon?: ReactNode;
}

/** One answer among a few large tiles. If `isOptional`, tapping the chosen one clears it. */
export function ChoiceField<Value extends string>({
	label,
	choices,
	value,
	onChange,
	hint,
	error,
	isOptional = false,
	className = "grid-cols-3",
}: {
	label: string;
	choices: Choice<Value>[];
	value: Value | null;
	onChange: (value: Value | null) => void;
	hint?: string;
	error?: string | false;
	isOptional?: boolean;
	/** The grid's columns. */
	className?: string;
}) {
	const id = useId();
	const notesId = `${id}-notes`;

	return (
		<div className="flex flex-col gap-2">
			<span id={id} className={FIELD_LABEL}>
				{label}
			</span>
			<RadioGroupPrimitive.Root
				aria-labelledby={id}
				aria-describedby={describedBy(notesId, hint, error)}
				aria-invalid={!!error}
				value={value ?? ""}
				onValueChange={(picked) => {
					const choice = choices.find((c) => c.value === picked);
					if (choice) {
						onChange(choice.value);
					}
				}}
				className={cn("grid gap-2", className)}
			>
				{choices.map((choice) => (
					<RadioGroupPrimitive.Item
						key={choice.value}
						value={choice.value}
						aria-label={choice.label}
						aria-describedby={
							choice.description
								? `${id}-${choice.value}-description`
								: undefined
						}
						onClick={() => {
							if (isOptional && choice.value === value) {
								onChange(null);
							}
						}}
						className={cn(
							"flex min-h-13 min-w-0 items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm leading-[18px] font-medium hover:bg-primary-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
							"data-[state=checked]:border-primary data-[state=checked]:bg-primary-50 data-[state=checked]:text-primary-700 data-[state=checked]:ring-1 data-[state=checked]:ring-primary",
							choice.description ? "text-left" : "justify-center text-center",
						)}
					>
						{choice.icon}
						<span className="flex min-w-0 flex-col gap-0.5">
							<span className={choice.description && "text-base font-semibold"}>
								{choice.label}
							</span>
							{choice.description && (
								<span
									id={`${id}-${choice.value}-description`}
									className="text-[13px] font-normal text-neutral-600"
								>
									{choice.description}
								</span>
							)}
						</span>
					</RadioGroupPrimitive.Item>
				))}
			</RadioGroupPrimitive.Root>
			<FieldNotes id={notesId} hint={hint} error={error} />
		</div>
	);
}
