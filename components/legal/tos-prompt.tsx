"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { acceptTos } from "@/lib/actions-tos";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import { TosAcceptanceDialog } from "./tos-acceptance-dialog";

export function TosPrompt({ legal }: { legal: TranslationType["legal"] }) {
	const [isOpen, setIsOpen] = useState(true);
	const router = useRouter();

	const handleAcceptTos = async () => {
		try {
			const result = await acceptTos();
			if (result.success) {
				setIsOpen(false);
				// Refresh the page to update the session
				router.refresh();
			} else {
				console.error("Failed to accept ToS:", result.error);
			}
		} catch (error) {
			console.error("Error accepting ToS:", error);
		}
	};

	const handleDeclineTos = () => {
		// Sign out the user if they decline ToS
		router.push("/api/auth/signout");
	};

	return (
		<TosAcceptanceDialog
			legal={legal}
			open={isOpen}
			onAccept={handleAcceptTos}
			onDecline={handleDeclineTos}
		/>
	);
}
