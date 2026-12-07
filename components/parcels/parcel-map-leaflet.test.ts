import L from "leaflet";
import { describe, expect, it } from "vitest";
import { renderParcelLayers } from "./parcel-map-leaflet";

describe("renderParcelLayers", () => {
	it("shows markup in a parcel name as plain text in every popup", () => {
		const name = '<b>North</b><img src="x" onerror="alert(1)">';
		const layers = L.layerGroup();

		renderParcelLayers(
			layers,
			[
				{
					id: "parcel-1",
					name,
					latitude: 44.1461,
					longitude: 9.6543,
					boundary: [
						{ lat: 44.1461, lng: 9.6543 },
						{ lat: 44.1463, lng: 9.6543 },
						{ lat: 44.1463, lng: 9.6546 },
					],
				},
			],
			undefined,
			null,
		);

		const popups = layers
			.getLayers()
			.map((layer) => layer.getPopup()?.getContent());

		// One for the outline, one for the marker.
		expect(popups).toHaveLength(2);
		for (const popup of popups) {
			if (!(popup instanceof HTMLElement)) {
				throw new Error("Expected the popup to be an element, not HTML text");
			}
			const title = popup.querySelector("h3");
			expect(title?.textContent).toBe(name);
			expect(title?.children).toHaveLength(0);
		}
	});
});
