import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and while React takes over its HTML, then true. For text that
 * depends on the visitor's time zone or browser language, which the server cannot know.
 */
export function useIsHydrated() {
	return useSyncExternalStore(
		subscribe,
		() => true,
		() => false,
	);
}
