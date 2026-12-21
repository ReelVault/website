import { FolderSearch, Globe } from "lucide-react";
import { useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { m } from "@/paraglide/messages";

import { ReassignLocalTab } from "./reassign-local-tab";
import { ReassignTmdbTab } from "./reassign-tmdb-tab";
import { parseFileNameInitial } from "./reassign-utils";

interface ReassignMediaFilePanelProps {
	mediaFileId: string;
	fileName: string;
	mediaType: "movie" | "tv_show";
	/** The dialog keeps its results in a scrollable box; the page scrolls with the whole page. */
	variant: "dialog" | "page";
	onSuccess: () => void;
}

/** The assignment flow shared by the reassign dialog and the media file's reassign page. */
export function ReassignMediaFilePanel({ mediaFileId, fileName, mediaType, variant, onSuccess }: ReassignMediaFilePanelProps) {
	const initial = parseFileNameInitial(fileName);
	const [activeTab, setActiveTab] = useState<"provider" | "library">("provider");

	const handleTabChange = (value: string) => {
		if (value === "provider" || value === "library") setActiveTab(value);
	};

	return (
		<Tabs value={activeTab} onValueChange={handleTabChange} className="mt-2 w-full">
			<TabsList className="grid w-full grid-cols-2">
				<TabsTrigger value="provider">
					<Globe className="size-4" />
					{m.components_reassign_tmdb_heading()}
				</TabsTrigger>
				<TabsTrigger value="library">
					<FolderSearch className="size-4" />
					{m.components_reassign_library_heading()}
				</TabsTrigger>
			</TabsList>

			<TabsContent value="provider">
				<ReassignTmdbTab
					mediaFileId={mediaFileId}
					mediaType={mediaType}
					initialTitle={initial.title}
					initialYear={initial.year}
					variant={variant}
					onSuccess={onSuccess}
				/>
			</TabsContent>

			<TabsContent value="library">
				<ReassignLocalTab mediaFileId={mediaFileId} mediaType={mediaType} variant={variant} onSuccess={onSuccess} />
			</TabsContent>
		</Tabs>
	);
}
