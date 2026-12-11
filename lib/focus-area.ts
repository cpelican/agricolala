import { useLayoutEffect, useRef } from "react";

// A control that goes away while it has focus (Undo once its time is up, a button replaced
// by another) leaves a keyboard or screen reader user on <body>, back at the top of the page.
// A focus area is the part of the page that replaces it: focus goes to its first control.

/** Spread on the element around controls that replace each other. */
export const FOCUS_AREA = { "data-focus-area": "" } as const;

export const getFocusArea = (element: Element) =>
	element.closest<HTMLElement>("[data-focus-area]");

/** Focuses the first control left in `area`, if it is still on the page. */
export function focusFirstControlIn(area: HTMLElement | null) {
	if (!area?.isConnected) {
		return false;
	}
	const control = [
		...area.querySelectorAll<HTMLElement>(
			'a[href], button:not([disabled]), input:not([type="hidden"], [disabled])',
		),
	].find(
		(candidate) =>
			candidate.tabIndex >= 0 &&
			candidate.checkVisibility({ visibilityProperty: true }),
	);
	control?.focus({ preventScroll: true });
	return control !== undefined;
}

/**
 * For a control that can go away while it has focus: focus then goes to what takes its
 * place in its focus area, not to <body>.
 */
export function useKeepFocusInArea<Control extends HTMLElement>() {
	const ref = useRef<Control>(null);
	useLayoutEffect(() => {
		const control = ref.current;
		// Runs while the control is still on the page, before what replaces it is.
		return () => {
			if (control && document.activeElement === control) {
				const area = getFocusArea(control);
				requestAnimationFrame(() => focusFirstControlIn(area));
			}
		};
	}, []);
	return ref;
}
