import type { FermentationAdditionKind } from "@prisma/client";
import {
	Droplet,
	Ellipsis,
	FlaskConical,
	type LucideIcon,
	Package,
	Shield,
	Sprout,
	Wind,
} from "lucide-react";

const icons: Record<FermentationAdditionKind, LucideIcon> = {
	YEAST: FlaskConical,
	PIED_DE_CUVE: Sprout,
	YEAST_HULLS: Package,
	AERATION: Wind,
	SO2: Droplet,
	INERT_GAS: Shield,
	OTHER: Ellipsis,
};

export function AdditionIcon({ kind }: { kind: FermentationAdditionKind }) {
	const Icon = icons[kind];
	return <Icon aria-hidden="true" className="size-5 flex-none" />;
}
