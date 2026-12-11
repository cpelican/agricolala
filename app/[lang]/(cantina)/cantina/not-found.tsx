import { NotFoundContent } from "@/components/layout/not-found-content";
import { sections } from "@/lib/app-shell";

export default function NotFound() {
	return <NotFoundContent homeHref={sections.cantina.homeHref} />;
}
