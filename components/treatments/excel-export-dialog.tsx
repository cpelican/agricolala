"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FOOTER_BUTTON, FormDialog } from "@/components/ui/form-dialog";
import { ChoiceField } from "@/components/ui/form-fields";
import { downloadTreatmentsExcel } from "@/lib/actions-export";
import { useToast } from "@/hooks/use-toast";
import { useTranslations } from "@/contexts/translations-context";

export function ExcelExportDialog() {
	const { t } = useTranslations();
	const [isOpen, setIsOpen] = useState(false);
	const [isDownloading, setIsDownloading] = useState(false);
	const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
	const { toast } = useToast();

	const currentYear = new Date().getFullYear();
	const yearOptions = Array.from({ length: 6 }, (_, i) => currentYear - i);

	const handleDownload = async () => {
		setIsDownloading(true);

		try {
			const result = await downloadTreatmentsExcel(selectedYear);

			if (result.success && result.data) {
				// Convert base64 to blob and download
				const byteCharacters = atob(result.data);
				const byteNumbers = new Array(byteCharacters.length);
				for (let i = 0; i < byteCharacters.length; i++) {
					byteNumbers[i] = byteCharacters.charCodeAt(i);
				}
				const byteArray = new Uint8Array(byteNumbers);
				const blob = new Blob([byteArray], {
					type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
				});

				// Create download link
				const url = window.URL.createObjectURL(blob);
				const link = document.createElement("a");
				link.href = url;
				link.download = result.filename || `treatments-${selectedYear}.xlsx`;
				document.body.appendChild(link);
				link.click();
				document.body.removeChild(link);
				window.URL.revokeObjectURL(url);

				toast({
					title: t("treatments.exportDialog.done"),
					description: t("treatments.exportDialog.doneDescription").replace(
						"{year}",
						String(selectedYear),
					),
				});

				setIsOpen(false);
			}
		} catch (error) {
			console.error("Error downloading Excel:", error);
			toast({
				title: t("treatments.exportDialog.failed"),
				description: t("treatments.exportDialog.failedDescription"),
				variant: "destructive",
			});
		} finally {
			setIsDownloading(false);
		}
	};

	return (
		<>
			<Button
				type="button"
				variant="outline"
				className="h-11 px-3.5"
				onClick={() => setIsOpen(true)}
			>
				<Download aria-hidden="true" />
				{t("treatments.export")}
			</Button>
			{isOpen && (
				<FormDialog
					title={t("treatments.exportDialog.title")}
					description={t("treatments.exportDialog.description")}
					onClose={() => setIsOpen(false)}
					onSubmit={() => void handleDownload()}
					isSaving={isDownloading}
					footer={
						<>
							<Button
								type="button"
								variant="outline"
								className="h-12 px-4 text-base"
								disabled={isDownloading}
								onClick={() => setIsOpen(false)}
							>
								{t("treatments.cancel")}
							</Button>
							<Button
								type="submit"
								disabled={isDownloading}
								className={FOOTER_BUTTON}
							>
								{isDownloading
									? t("treatments.exportDialog.exporting")
									: t("treatments.exportDialog.export")}
							</Button>
						</>
					}
				>
					<ChoiceField
						label={t("treatments.exportDialog.year")}
						choices={yearOptions.map((year) => ({
							value: String(year),
							label: String(year),
						}))}
						value={String(selectedYear)}
						onChange={(year) => year && setSelectedYear(Number(year))}
					/>
				</FormDialog>
			)}
		</>
	);
}
