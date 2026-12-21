import type { CurationFinding } from "@reelvault/sdk/client";
import { useState } from "react";

import { useCurationCandidates } from "@/client/hooks/use-admin-curation";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { CurationSuspectDetails } from "./curation-suspect-details";

/** Longest FFmpeg message shown per file; the stored finding keeps more. */
const DECODE_PREVIEW_LENGTH = 600;

/** What each source adds to a finding: the audit's reasons, FFmpeg's messages, or an on-request provider search. */
export function CurationFindingDetails({ finding }: { finding: CurationFinding }) {
	if (finding.suspect !== null) return <CurationSuspectDetails suspect={finding.suspect} mediaFileId={finding.mediaFileId} />;

	if (finding.decodeErrors !== null) {
		return (
			<pre className="bg-muted/30 border-border/50 text-muted-foreground max-h-40 overflow-auto rounded-lg border p-2.5 text-xs break-words whitespace-pre-wrap">
				{finding.decodeErrors.slice(0, DECODE_PREVIEW_LENGTH)}
			</pre>
		);
	}

	if (finding.source === "scan" && finding.reason === "no_metadata_match" && finding.status === "active") {
		return <CandidateSearch libraryId={finding.libraryId} filePath={finding.filePath} />;
	}

	return null;
}

function CandidateSearch({ libraryId, filePath }: { libraryId: string; filePath: string }) {
	const [open, setOpen] = useState(false);

	return (
		<div className="flex flex-col gap-2">
			<Button variant="outline" size="sm" className="w-fit" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
				{m.admin_libraries_finding_find_candidates()}
			</Button>
			{open && <CandidateResults libraryId={libraryId} filePath={filePath} />}
		</div>
	);
}

/** Provider matches for the title parsed from the file name. Mounted only after the admin asks, so the search is on request. */
function CandidateResults({ libraryId, filePath }: { libraryId: string; filePath: string }) {
	const { data, isLoading, isError, error, refetch } = useCurationCandidates(libraryId, filePath);

	if (isLoading) return <AppLoadingState className="min-h-16" />;
	if (isError && data === undefined) return <AppErrorState error={error} onRetry={() => detach(refetch())} />;
	if (!data || data.searchTitle === null) {
		return <p className="text-muted-foreground text-xs">{m.admin_libraries_finding_candidates_nothing_searched()}</p>;
	}

	const searched =
		data.searchYear === null
			? m.admin_libraries_finding_candidates_searched({ title: data.searchTitle })
			: m.admin_libraries_finding_candidates_searched_year({ title: data.searchTitle, year: data.searchYear });
	const results = data.candidates.flatMap((provider) => provider.results.map((result) => ({ ...result, providerId: provider.providerId })));

	return (
		<div className="border-border/60 flex flex-col gap-2 border-t pt-2">
			<p className="text-muted-foreground text-xs">{searched}</p>
			{results.length === 0 ? (
				<p className="text-muted-foreground text-xs">{m.admin_libraries_finding_candidates_empty()}</p>
			) : (
				<ul className="flex flex-col gap-1">
					{results.map((result) => (
						<li key={`${result.providerId}:${result.externalId}`} className="flex items-baseline gap-2 text-xs">
							<span className="text-muted-foreground font-mono">{result.providerId}</span>
							<span className="text-foreground truncate">{result.title}</span>
							{result.releaseDate && <span className="text-muted-foreground">{result.releaseDate.slice(0, 4)}</span>}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
