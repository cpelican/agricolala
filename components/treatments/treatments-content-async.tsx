import {
	getParcels,
	getStageByParcel,
	type TreatmentType,
} from "@/lib/data-fetcher";
import { TreatmentsContent } from "./treatments-content";

interface TreatmentsContentAsyncProps {
	treatmentsPromise: Promise<TreatmentType[]>;
	currentUserId: string;
}

export async function TreatmentsContentAsync({
	treatmentsPromise,
	currentUserId,
}: TreatmentsContentAsyncProps) {
	const [treatments, parcels, stages] = await Promise.all([
		treatmentsPromise,
		getParcels(currentUserId),
		getStageByParcel(currentUserId),
	]);
	return (
		<TreatmentsContent
			treatments={treatments}
			parcels={parcels}
			stages={stages}
			currentUserId={currentUserId}
		/>
	);
}
