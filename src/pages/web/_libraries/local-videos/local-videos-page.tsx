import { usePageTitle } from "@/hooks/use-page-title";
import { m } from "@/paraglide/messages";

import { RedirectToFirstLibrary } from "../components/redirect-to-first-library";

export default function LocalVideosPage() {
	usePageTitle(m.navbar_local_videos());

	return <RedirectToFirstLibrary libraryType="local_videos" />;
}
