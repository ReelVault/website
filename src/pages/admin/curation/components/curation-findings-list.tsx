import type { CurationFinding } from "@/client/admin-curation-api";
import { Badge } from "@/components/ui/badge";
import { m } from "@/paraglide/messages";
import { translateByKey } from "@/utils/translate-error";

interface CurationFindingsListProps {
	items: readonly CurationFinding[];
	selected: ReadonlySet<string>;
	onToggle: (finding: CurationFinding) => void;
	onToggleAll: () => void;
}

/** One server page of findings; the checkbox selection is the only client-side state here. */
export function CurationFindingsList({ items, selected, onToggle, onToggleAll }: CurationFindingsListProps) {
	const allOnPageSelected = items.length > 0 && items.every((item) => selected.has(item.filePath));

	return (
		<div className="border-border/70 bg-card flex flex-col rounded-xl border">
			<div className="border-border/70 flex items-center justify-between gap-3 border-b px-4 py-3">
				<label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
					<input
						type="checkbox"
						className="accent-primary size-4"
						checked={allOnPageSelected}
						onChange={onToggleAll}
						aria-label={m.admin_curation_select_all()}
					/>
					{m.admin_curation_select_all()}
				</label>
				<span className="text-muted-foreground text-xs">{m.admin_curation_page_count({ count: items.length })}</span>
			</div>
			<ul className="divide-border/70 divide-y">
				{items.map((finding) => (
					<li key={finding.filePath} className="flex items-start gap-3 px-4 py-3">
						<input
							type="checkbox"
							className="accent-primary mt-1 size-4 shrink-0"
							checked={selected.has(finding.filePath)}
							onChange={() => onToggle(finding)}
							aria-label={m.admin_curation_select_file({ fileName: finding.fileName })}
						/>
						<div className="flex min-w-0 flex-1 flex-col gap-1.5">
							<p className="text-foreground font-mono text-xs break-all" title={finding.filePath}>
								{finding.filePath}
							</p>
							<div className="flex flex-wrap items-center gap-1.5">
								<Badge variant="outline" size="sm">
									{translateByKey(`scan_reason_${finding.reason}`)}
								</Badge>
								{finding.status === "ignored" && (
									<Badge variant="muted" size="sm">
										{m.admin_curation_status_ignored()}
									</Badge>
								)}
								{finding.blocked && (
									<Badge variant="destructive" size="sm">
										{m.admin_curation_blocked_yes()}
									</Badge>
								)}
							</div>
						</div>
					</li>
				))}
			</ul>
		</div>
	);
}
