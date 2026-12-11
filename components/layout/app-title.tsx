import { AppIcon } from "./app-icon";

// Same as the welcome header: 20px bold, dark green held to 30% then lime.
const WORDMARK =
	"wordmark-gradient text-xl leading-6 font-bold tracking-[-0.01em]";

/** Agricolala's leaf and name, as shown in the header of every section. */
export function AppTitle() {
	return (
		<>
			<AppIcon priority />
			<span className={WORDMARK}>Agricolala</span>
		</>
	);
}
