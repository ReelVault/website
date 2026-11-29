import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";
import { CURATION_REASONS, CURATION_STATUSES, type CurationPageSearch, pickCurationValue } from "@/types/search-params";
import { translateByKey } from "@/utils/translate-error";

const ANY = "any";

interface CurationFilterBarProps {
	filters: CurationPageSearch;
	libraries: ReadonlyArray<{ id: string; name: string }>;
	onChange: (patch: Partial<CurationPageSearch>) => void;
	onReset: () => void;
}

/** Filters stay in the URL; every change is sent to the server on the next query. */
export function CurationFilterBar({ filters, libraries, onChange, onReset }: CurationFilterBarProps) {
	return (
		<div className="border-border/70 bg-card flex flex-col gap-3 rounded-xl border p-4">
			<div className="relative">
				<Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden="true" />
				<Input
					type="search"
					leadingIcon
					value={filters.q ?? ""}
					onChange={(event) => onChange({ q: event.target.value || undefined })}
					placeholder={m.admin_curation_search_placeholder()}
					aria-label={m.admin_curation_search_placeholder()}
				/>
			</div>
			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
				<Field className="gap-2">
					<FieldLabel>{m.admin_curation_library_label()}</FieldLabel>
					<Select
						value={filters.libraryId ?? ANY}
						onValueChange={(value) => onChange({ libraryId: value === null || value === ANY ? undefined : value })}
					>
						<SelectTrigger aria-label={m.admin_curation_library_label()}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ANY}>{m.admin_curation_library_all()}</SelectItem>
							{libraries.map((library) => (
								<SelectItem key={library.id} value={library.id}>
									{library.name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</Field>
				<Field className="gap-2">
					<FieldLabel>{m.admin_curation_status_label()}</FieldLabel>
					<Select
						value={filters.status ?? "active"}
						onValueChange={(value) => onChange({ status: pickCurationValue(value, CURATION_STATUSES) })}
					>
						<SelectTrigger aria-label={m.admin_curation_status_label()}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">{m.admin_curation_status_all()}</SelectItem>
							<SelectItem value="active">{m.admin_curation_status_active()}</SelectItem>
							<SelectItem value="ignored">{m.admin_curation_status_ignored()}</SelectItem>
						</SelectContent>
					</Select>
				</Field>
				<Field className="gap-2">
					<FieldLabel>{m.admin_curation_reason_label()}</FieldLabel>
					<Select value={filters.reason ?? ANY} onValueChange={(value) => onChange({ reason: pickCurationValue(value, CURATION_REASONS) })}>
						<SelectTrigger aria-label={m.admin_curation_reason_label()}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ANY}>{m.admin_curation_reason_all()}</SelectItem>
							{(["recognition_failed", "type_mismatch", "no_metadata_match", "probe_failed"] as const).map((reason) => (
								<SelectItem key={reason} value={reason}>
									{translateByKey(`scan_reason_${reason}`)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</Field>
				<Field className="gap-2">
					<FieldLabel>{m.admin_curation_blocked_label()}</FieldLabel>
					<Select
						value={filters.blocked === undefined ? ANY : String(filters.blocked)}
						onValueChange={(value) => onChange({ blocked: value === null || value === ANY ? undefined : value === "true" })}
					>
						<SelectTrigger aria-label={m.admin_curation_blocked_label()}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ANY}>{m.admin_curation_blocked_all()}</SelectItem>
							<SelectItem value="true">{m.admin_curation_blocked_yes()}</SelectItem>
							<SelectItem value="false">{m.admin_curation_blocked_no()}</SelectItem>
						</SelectContent>
					</Select>
				</Field>
			</div>
			<Button type="button" variant="ghost" size="sm" className="w-fit" onClick={onReset}>
				{m.admin_curation_reset_filters()}
			</Button>
		</div>
	);
}
