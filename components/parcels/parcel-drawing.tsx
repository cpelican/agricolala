"use client";

import type L from "leaflet";
import {
	type MouseEvent,
	type RefObject,
	useEffect,
	useId,
	useRef,
} from "react";

// Drawing a parcel without a pointer: the map moves with the arrows, Enter or Space adds a
// corner at its centre. Nothing here shows for a pointer user.

/**
 * While drawing, a tap on the map adds a corner where it lands; Enter or Space on the focused
 * map adds one at its centre.
 */
export function addCornersWhileDrawing(
	map: L.Map,
	drawingRef: RefObject<
		{ onVertexAdd: (lat: number, lng: number) => void } | undefined
	>,
) {
	map.on("click", (e: L.LeafletMouseEvent) => {
		drawingRef.current?.onVertexAdd(e.latlng.lat, e.latlng.lng);
	});

	map.on("keydown", (e: L.LeafletKeyboardEvent) => {
		const { key, target, repeat, altKey, ctrlKey, metaKey, shiftKey } =
			e.originalEvent;
		const isAddKey =
			(key === "Enter" || key === " ") &&
			!(altKey || ctrlKey || metaKey || shiftKey);
		if (!isAddKey || repeat || target !== map.getContainer()) {
			return;
		}
		const drawing = drawingRef.current;
		if (drawing) {
			e.originalEvent.preventDefault();
			const center = map.getCenter();
			drawing.onVertexAdd(center.lat, center.lng);
		}
	});
}

/**
 * While the map has keyboard focus: the keys, and a crosshair where Enter adds a corner.
 * Screen readers read the keys when the map gets focus.
 */
export function DrawingKeyboardAid({
	mapRef,
	drawing,
	hint,
}: {
	/** The map's element, described by the hint while drawing. */
	mapRef: RefObject<HTMLElement | null>;
	drawing: object | undefined;
	hint: string;
}) {
	const id = useId();
	useEffect(() => {
		const map = mapRef.current;
		if (!drawing || !map) {
			return;
		}
		map.setAttribute("aria-describedby", id);
		return () => map.removeAttribute("aria-describedby");
	}, [mapRef, drawing, id]);

	if (!drawing) {
		return null;
	}
	return (
		<>
			{/* The map is the previous sibling, a `peer`: both show only while it has keyboard focus. */}
			<p
				id={id}
				className="sr-only peer-focus-visible:not-sr-only peer-focus-visible:pointer-events-none peer-focus-visible:absolute peer-focus-visible:top-2 peer-focus-visible:right-2 peer-focus-visible:left-14 peer-focus-visible:z-[5] peer-focus-visible:rounded-md peer-focus-visible:bg-background/90 peer-focus-visible:px-3 peer-focus-visible:py-2 peer-focus-visible:text-sm peer-focus-visible:shadow-sm"
			>
				{hint}
			</p>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute top-1/2 left-1/2 z-[5] hidden size-6 -translate-x-1/2 -translate-y-1/2 peer-focus-visible:block"
			>
				<div className="absolute top-1/2 left-0 h-0.5 w-full -translate-y-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
				<div className="absolute top-0 left-1/2 h-full w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.5)]" />
			</div>
		</>
	);
}

/** Read out after each corner: the drawing itself says nothing to a screen reader. */
export function CornerCount({
	count,
	label,
}: {
	count: number;
	label: string;
}) {
	return (
		<p role="status" className="sr-only">
			{count > 0 ? label.replace("{count}", String(count)) : null}
		</p>
	);
}

type FocusTarget = "map" | "addButton";

/**
 * The button that had focus goes away when drawing starts or ends: a keyboard user's focus
 * moves to what replaces it, the map or the Add button. A pointer user's stays where it is.
 */
export function useDrawingFocus(isDrawing: boolean, showAddDialog: boolean) {
	const mapAreaRef = useRef<HTMLDivElement>(null);
	const addButtonRef = useRef<HTMLButtonElement>(null);
	const nextRef = useRef<FocusTarget | null>(null);

	useEffect(() => {
		const target =
			nextRef.current === "map" && isDrawing
				? mapAreaRef.current?.querySelector<HTMLElement>('[role="application"]')
				: nextRef.current === "addButton"
					? addButtonRef.current
					: null;
		if (target) {
			target.focus({ preventScroll: true });
			nextRef.current = null;
		}
	}, [isDrawing, showAddDialog]);

	/** After a click: focus `target` once it is on screen, if the click came from a key. */
	const moveFocusAfter = (event: MouseEvent, target: FocusTarget) => {
		// A click from Enter or Space has no pointer press: detail is 0.
		nextRef.current = event.detail === 0 ? target : null;
	};

	return { mapAreaRef, addButtonRef, moveFocusAfter };
}
