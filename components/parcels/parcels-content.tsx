"use client";

import { ChevronRight, MapPin, Plus, X } from "lucide-react";
import { LocaleLink } from "../locale/locale-link";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { CultureType } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { AddParcelDialog } from "./add-parcel-dialog";
import { ParcelMapWrapper } from "./parcel-map-wrapper";
import { type ParcelWithTreatments } from "@/lib/data-fetcher";
import type { CurrentParcelStage } from "@/lib/phenology-observations";
import { ParcelStageRow } from "../phenology/parcel-stage-row";
import { useTranslations } from "@/contexts/translations-context";
import {
	type ParcelBoundary,
	type ParcelBoundaryPoint,
	computeParcelAreaM2,
	formatParcelAreaDisplay,
} from "@/lib/parcel-geometry";

/** A click from Enter or Space, not from a pointer. */
const isFromKeyboard = (event: MouseEvent) => event.detail === 0;

interface ParcelsContentProps {
	parcels: ParcelWithTreatments[];
	stages: CurrentParcelStage[];
}

export function ParcelsContent({ parcels, stages }: ParcelsContentProps) {
	const [showAddDialog, setShowAddDialog] = useState(false);
	const [showEmptyState, setShowEmptyState] = useState(true);
	const [isDrawing, setIsDrawing] = useState(false);
	const [draftVertices, setDraftVertices] = useState<ParcelBoundaryPoint[]>([]);
	const [completedBoundary, setCompletedBoundary] =
		useState<ParcelBoundary | null>(null);
	const { t } = useTranslations();
	const mapAreaRef = useRef<HTMLDivElement>(null);
	const addButtonRef = useRef<HTMLButtonElement>(null);
	// The button that had focus goes away when drawing starts or ends: a keyboard user's focus
	// moves to what replaces it, the map or the Add button. A pointer user's stays put.
	const focusNextRef = useRef<"map" | "addButton" | null>(null);

	useEffect(() => {
		const target = focusNextRef.current;
		if (target === "map" && isDrawing) {
			mapAreaRef.current
				?.querySelector<HTMLElement>('[role="application"]')
				?.focus({ preventScroll: true });
			focusNextRef.current = null;
		} else if (target === "addButton" && addButtonRef.current) {
			addButtonRef.current.focus({ preventScroll: true });
			focusNextRef.current = null;
		}
	}, [isDrawing, showAddDialog]);

	const handleStartDrawing = (event: MouseEvent) => {
		focusNextRef.current = isFromKeyboard(event) ? "map" : null;
		setIsDrawing(true);
		setDraftVertices([]);
		setCompletedBoundary(null);
		setShowEmptyState(false);
	};

	const handleVertexAdd = (lat: number, lng: number) => {
		if (!isDrawing) {
			return;
		}
		setDraftVertices((prev) => [...prev, { lat, lng }]);
	};

	const handleUndoShape = () => {
		setDraftVertices([]);
	};

	const handleCancelDrawing = (event: MouseEvent) => {
		focusNextRef.current = isFromKeyboard(event) ? "addButton" : null;
		setIsDrawing(false);
		setDraftVertices([]);
		setCompletedBoundary(null);
	};

	const handleFinishShape = (event: MouseEvent) => {
		if (draftVertices.length < 3) {
			return;
		}
		// Back to the Add button once the parcel's form closes.
		focusNextRef.current = isFromKeyboard(event) ? "addButton" : null;
		setCompletedBoundary([...draftVertices]);
		setIsDrawing(false);
		setShowAddDialog(true);
	};

	return (
		<div className="p-4 space-y-4">
			<Card>
				{/* isolate: the map's controls stack above the map only, never above a dialog. */}
				<CardContent ref={mapAreaRef} className="p-0 relative isolate">
					<ParcelMapWrapper
						parcels={parcels}
						drawing={
							isDrawing
								? { vertices: draftVertices, onVertexAdd: handleVertexAdd }
								: undefined
						}
					/>
					{!isDrawing && !showAddDialog && (
						<TooltipProvider>
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										ref={addButtonRef}
										type="button"
										variant="outline"
										className="absolute top-3 right-3 z-10 h-10 bg-background text-foreground shadow-md"
										onClick={handleStartDrawing}
									>
										{t("parcels.addParcel")}
										<Plus className="h-4 w-4" />
									</Button>
								</TooltipTrigger>
								<TooltipContent side="left">
									{t("parcels.drawParcelHint")}
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
					)}
					{isDrawing && (
						<div className="absolute bottom-3 left-3 right-3 z-10 flex flex-col gap-2 rounded-lg border bg-background p-2 shadow-md">
							<p className="text-center text-sm text-muted-foreground">
								{t("parcels.drawInstructions")}
							</p>
							<p role="status" className="sr-only">
								{draftVertices.length > 0 &&
									t("parcels.cornerCount").replace(
										"{count}",
										String(draftVertices.length),
									)}
							</p>
							<div className="flex flex-wrap justify-center gap-2">
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="bg-background"
									onClick={handleUndoShape}
									disabled={draftVertices.length === 0}
									aria-label={t("parcels.undoPoint")}
								>
									{t("parcels.undoPoint")}
								</Button>
								<Button
									type="button"
									size="sm"
									onClick={handleFinishShape}
									disabled={draftVertices.length < 3}
									aria-label={t("parcels.finishShape")}
								>
									{t("parcels.finishShape")}
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="bg-background"
									onClick={handleCancelDrawing}
									aria-label={t("parcels.cancelDrawing")}
								>
									{t("parcels.cancelDrawing")}
								</Button>
							</div>
						</div>
					)}
					{parcels.length === 0 && showEmptyState && !isDrawing && (
						<div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white/90 p-8 rounded-lg shadow-lg text-center max-w-xs">
							<Button
								variant="ghost"
								size="sm"
								className="absolute top-3 right-3 h-6 w-6 p-0"
								aria-label={t("common.close")}
								onClick={() => setShowEmptyState(false)}
							>
								<X className="h-4 w-4" />
							</Button>
							<p className="text-neutral-700 font-medium">
								{t("parcels.clickMapToAddFirst")}
							</p>
							<p className="text-sm text-muted-foreground mt-1">
								{t("parcels.zoomInToFindLocation")}
							</p>
						</div>
					)}
				</CardContent>
			</Card>

			{parcels.length > 0 && (
				<div className="grid gap-4">
					{parcels.map((parcel) => (
						<Card key={parcel.id}>
							<CardContent className="p-4 space-y-3">
								<div className="flex justify-between items-center">
									<LocaleLink href={`/parcels/${parcel.id}`} className="flex-1">
										<div>
											<h3 className="font-semibold">{parcel.name}</h3>
											<p className="text-sm text-muted-foreground">
												{parcel.type === CultureType.PEACHES
													? t("parcels.peaches")
													: t("parcels.wineyard")}
											</p>
											<p className="text-sm text-muted-foreground">
												{formatParcelAreaDisplay(parcel)}
											</p>
											<div className="flex items-center text-neutral-400 mt-2">
												<MapPin className="h-4 w-4 mr-1" />
												<span className="text-xs">
													{parcel.latitude.toFixed(4)},{" "}
													{parcel.longitude.toFixed(4)}
												</span>
											</div>
										</div>
									</LocaleLink>
									<div className="">
										<ChevronRight className="h-6 w-6 text-neutral-400" />
									</div>
								</div>
								<ParcelStageRow
									parcelId={parcel.id}
									parcelName={parcel.name}
									observation={
										stages.find((stage) => stage.parcelId === parcel.id) ?? null
									}
								/>
							</CardContent>
						</Card>
					))}
				</div>
			)}

			<AddParcelDialog
				open={showAddDialog}
				onOpenChange={(open) => {
					setShowAddDialog(open);
					if (!open) {
						setCompletedBoundary(null);
						setDraftVertices([]);
					}
				}}
				boundary={completedBoundary}
				previewAreaM2={
					completedBoundary ? computeParcelAreaM2(completedBoundary) : undefined
				}
			/>
		</div>
	);
}
