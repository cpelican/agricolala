import L from "leaflet";

// The markers drawn on the parcel map.

export const vertexIcon = L.divIcon({
	className: "parcel-draw-vertex",
	html: `<div class="w-3 h-3 bg-emerald-600 rounded-full border-2 border-white shadow"></div>`,
	iconSize: [12, 12],
	iconAnchor: [6, 6],
});

export const highlightedIcon = L.divIcon({
	className: "highlighted-parcel-marker",
	html: `<div class="w-6 h-6 bg-red-500 rounded-full border-4 border-white shadow-lg animate-pulse"></div>`,
	iconSize: [24, 24],
	iconAnchor: [12, 12],
});

export const parcelMarkerIcon = L.divIcon({
	className: "parcel-centroid-marker",
	html: `<div class="w-3 h-3 bg-blue-500 rounded-full border-2 border-white shadow"></div>`,
	iconSize: [12, 12],
	iconAnchor: [6, 6],
});

export const userLocationIcon = L.divIcon({
	className: "user-location-marker",
	html: `<div class="w-4 h-4 bg-sky-500 rounded-full border-2 border-white shadow-lg"></div>`,
	iconSize: [16, 16],
	iconAnchor: [8, 8],
});

// Leaflet makes markers buttons in the Tab order, but a div icon has no name: give it one.
export function nameMarker(marker: L.Marker, name: string) {
	return marker.on("add", () => {
		marker.getElement()?.setAttribute("aria-label", name);
	});
}
