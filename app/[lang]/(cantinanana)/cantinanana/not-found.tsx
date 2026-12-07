import { NotFoundContent } from "@/components/layout/not-found-content";
import { apps } from "@/lib/app-shell";

export default function NotFound() {
	return <NotFoundContent homeHref={apps.cantinanana.homeHref} />;
}
