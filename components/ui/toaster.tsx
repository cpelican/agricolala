"use client";

import { useTranslations } from "@/contexts/translations-context";
import { useToast } from "@/hooks/use-toast";
import {
	Toast,
	ToastClose,
	ToastDescription,
	ToastProvider,
	ToastTitle,
	ToastViewport,
} from "@/components/ui/toast";

export function Toaster() {
	const { toasts } = useToast();
	const { common } = useTranslations().translations;

	return (
		<ToastProvider label={common.notification}>
			{toasts.map(({ id, title, description, action, ...props }) => (
				<Toast key={id} {...props}>
					<div className="grid gap-1">
						{title && <ToastTitle>{title}</ToastTitle>}
						{description && <ToastDescription>{description}</ToastDescription>}
					</div>
					{action}
					<ToastClose aria-label={common.close} />
				</Toast>
			))}
			<ToastViewport label={common.notifications} />
		</ToastProvider>
	);
}
