import { LibraryView } from "../components/library-view";

export default function SeriesByIdPage({ id = "" }: { id?: string }) {
	return <LibraryView id={id} libraryType="tv_shows" />;
}
