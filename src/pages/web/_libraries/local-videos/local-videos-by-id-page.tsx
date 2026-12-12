import { LibraryView } from "../components/library-view";

export default function LocalVideosByIdPage({ id = "" }: { id?: string }) {
	return <LibraryView id={id} libraryType="local_videos" />;
}
