import { Download, Upload } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminSearch } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface MarkerFilterBarProps {
	search: string;
	onSearchChange: (value: string) => void;
	typeFilter: string;
	onTypeFilterChange: (value: string) => void;
	sourceFilter: string;
	onSourceFilterChange: (value: string) => void;
	onExport: () => void;
	onImportFile: (file: File) => void;
}

export function MarkerFilterBar({
	search,
	onSearchChange,
	typeFilter,
	onTypeFilterChange,
	sourceFilter,
	onSourceFilterChange,
	onExport,
	onImportFile,
}: MarkerFilterBarProps) {
	const importInputRef = useRef<HTMLInputElement>(null);

	return (
		<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_11rem_11rem_auto]">
			<AdminSearch value={search} onChange={onSearchChange} placeholder={m.admin_markers_search_placeholder()} className="w-full" />
			<Select value={typeFilter} onValueChange={(val) => onTypeFilterChange(val ?? "all")}>
				<SelectTrigger className="w-full" aria-label={m.admin_markers_filter_type()}>
					<SelectValue placeholder={m.admin_markers_filter_type()} />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="all">{m.plugins_all_types()}</SelectItem>
					<SelectItem value="intro">{m.plugins_markers_intro()}</SelectItem>
					<SelectItem value="credits">{m.plugins_markers_credits_word()}</SelectItem>
					<SelectItem value="recap">{m.plugins_community_markers_shortcut_recap()}</SelectItem>
					<SelectItem value="chapter">{m.plugins_markers_chapter()}</SelectItem>
					<SelectItem value="highlight">{m.plugins_markers_highlight_word()}</SelectItem>
				</SelectContent>
			</Select>
			<Select value={sourceFilter} onValueChange={(val) => onSourceFilterChange(val ?? "all")}>
				<SelectTrigger className="w-full" aria-label={m.admin_markers_source()}>
					<SelectValue placeholder={m.admin_markers_source()} />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="all">{m.admin_markers_all_sources()}</SelectItem>
					<SelectItem value="manual">{m.admin_markers_manual()}</SelectItem>
					<SelectItem value="plugin">{m.admin_plugins_no_config_desc_1()}</SelectItem>
					<SelectItem value="automatic">{m.admin_markers_automatic()}</SelectItem>
				</SelectContent>
			</Select>
			<div className="flex items-center gap-2">
				<Button variant="outline" className="flex-1 xl:flex-none" onClick={onExport}>
					<Download />
					{m.admin_markers_export()}
				</Button>
				<Button variant="outline" className="flex-1 xl:flex-none" onClick={() => importInputRef.current?.click()}>
					<Upload />
					{m.admin_markers_import()}
				</Button>
			</div>
			<input
				ref={importInputRef}
				type="file"
				accept=".ndjson,.jsonl,application/x-ndjson,text/plain"
				aria-label={m.admin_markers_import()}
				className="sr-only"
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = "";
					if (file) onImportFile(file);
				}}
			/>
		</div>
	);
}
