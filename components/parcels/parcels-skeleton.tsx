"use client";

import { useTranslations } from "@/contexts/translations-context";
import { ParcelMapSkeleton } from "@/components/parcels/parcel-map-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export function ParcelsSkeleton() {
	const { common } = useTranslations().translations;
	return (
		<div
			className="p-4 space-y-4"
			role="status"
			aria-busy="true"
			aria-label={common.loading}
		>
			<div className="space-y-2">
				<Skeleton className="ml-auto h-4 w-32" />
				<ParcelMapSkeleton />
			</div>

			<div className="grid gap-4">
				{Array.from({ length: 3 }).map((_, i) => (
					<div key={i} className="p-4 border rounded-lg space-y-3">
						<Skeleton className="h-5 w-32" />
						<Skeleton className="h-4 w-24" />
						<Skeleton className="h-4 w-20" />
						<div className="flex items-center space-x-2">
							<Skeleton className="h-4 w-4" />
							<Skeleton className="h-3 w-32" />
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
