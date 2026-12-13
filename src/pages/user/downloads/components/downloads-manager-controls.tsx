import type { DownloadBulkAction, DownloadsListItem } from "@reelvault/sdk/client";
import { Wifi } from "lucide-react";
import type { DownloadsListParams } from "@/client/hooks/use-downloads";
import { ConfirmAction } from "@/components/confirm-action";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { detach } from "@/lib/detach";
import { canRunDownloadAction } from "@/pages/user/downloads/download-actions";
import { m } from "@/paraglide/messages";

const STATUS_OPTIONS: Array<{ value: DownloadsListParams["status"]; label: () => string }> = [
	{ value: "all", label: () => m.common_all() },
	{ value: "pending", label: () => m.user_downloads_status_pending() },
	{ value: "processing", label: () => m.common_processing() },
	{ value: "completed", label: () => m.user_downloads_status_completed() },
	{ value: "failed", label: () => m.user_downloads_status_failed() },
	{ value: "cancelled", label: () => m.common_cancelled() },
];

const SORT_OPTIONS = [
	{ value: "createdAt-desc", label: () => m.user_downloads_sort_newest() },
	{ value: "createdAt-asc", label: () => m.user_downloads_sort_oldest() },
	{ value: "title-asc", label: () => m.user_downloads_sort_title_asc() },
	{ value: "fileName-desc", label: () => m.user_downloads_sort_name_desc() },
	{ value: "size-desc", label: () => m.user_downloads_sort_largest() },
] as const;

const STATUS_VALUES = ["all", "pending", "processing", "completed", "failed", "cancelled"] as const;
const TYPE_VALUES = ["all", "series", "movie"] as const;

function parseStatus(value: string | null): NonNullable<DownloadsListParams["status"]> {
	return STATUS_VALUES.find((status) => status === value) ?? "all";
}

function parseType(value: string | null): NonNullable<DownloadsListParams["type"]> {
	return TYPE_VALUES.find((type) => type === value) ?? "all";
}

function splitSort(value: string | null): Pick<DownloadsListParams, "sortBy" | "sortOrder"> {
	const [sortBy, sortOrder] = (value ?? "").split("-");

	return {
		sortBy:
			sortBy === "createdAt" || sortBy === "title" || sortBy === "size" || sortBy === "fileName" || sortBy === "status"
				? sortBy
				: "createdAt",
		sortOrder: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : "desc",
	};
}

interface DownloadsManagerControlsProps {
	params: DownloadsListParams;
	onParamsChange: (patch: Partial<DownloadsListParams>) => void;
	search: string;
	onSearchChange: (value: string) => void;
	selectedJobs: readonly DownloadsListItem[];
	allOnPageSelected: boolean;
	onToggleAllOnPage: () => void;
	// May return the bulk promise so the delete confirmation can await it.
	onBulkAction: (action: DownloadBulkAction) => Promise<void> | void;
	isBulkBusy: boolean;
	wifiOnly: boolean;
	onWifiOnlyChange: (value: boolean) => void;
}

export function DownloadsManagerControls({
	params,
	onParamsChange,
	search,
	onSearchChange,
	selectedJobs,
	allOnPageSelected,
	onToggleAllOnPage,
	onBulkAction,
	isBulkBusy,
	wifiOnly,
	onWifiOnlyChange,
}: DownloadsManagerControlsProps) {
	const sortValue = `${params.sortBy ?? "createdAt"}-${params.sortOrder ?? "desc"}`;
	const deletableCount = selectedJobs.filter((job) => canRunDownloadAction(job, "delete")).length;

	return (
		<Card variant="subtle" padding="none">
			<div className="flex flex-col gap-4 p-4">
				<div className="flex flex-wrap items-center gap-3">
					<Label htmlFor="select-all-downloads-on-page" className="cursor-pointer">
						<input
							id="select-all-downloads-on-page"
							type="checkbox"
							className="accent-primary size-4"
							checked={allOnPageSelected}
							onChange={onToggleAllOnPage}
						/>
						{m.user_downloads_select_all_on_page()}
					</Label>
					<span className="text-muted-foreground text-xs">{m.user_downloads_selected_count({ count: selectedJobs.length })}</span>
					<div className="ml-auto flex flex-wrap items-center gap-2">
						<Button
							variant="outline"
							size="sm"
							className="min-h-10"
							disabled={isBulkBusy || !selectedJobs.some((job) => canRunDownloadAction(job, "retry"))}
							onClick={() => {
								detach(Promise.resolve(onBulkAction("retry")));
							}}
						>
							{m.user_retry_download()}
						</Button>
						<Button
							variant="outline"
							size="sm"
							className="min-h-10"
							disabled={isBulkBusy || !selectedJobs.some((job) => canRunDownloadAction(job, "cancel"))}
							onClick={() => {
								detach(Promise.resolve(onBulkAction("cancel")));
							}}
						>
							{m.common_cancel()}
						</Button>
						<ConfirmAction
							trigger={
								<Button
									variant="destructive-ghost"
									size="sm"
									className="min-h-10"
									disabled={isBulkBusy || !selectedJobs.some((job) => canRunDownloadAction(job, "delete"))}
								>
									{m.common_delete()}
								</Button>
							}
							title={m.user_delete_file_confirm()}
							description={`${m.user_downloads_selected_count({ count: deletableCount })} ${m.user_buffered_file_removal()}`}
							confirmLabel={m.admin_logs_delete_file()}
							onConfirm={() => onBulkAction("delete")}
						/>
					</div>
				</div>

				<div className="flex flex-wrap items-end gap-3">
					<div className="flex min-w-48 flex-1 flex-col gap-1.5">
						<span className="text-muted-foreground text-xs font-semibold">{m.user_downloads_search_label()}</span>
						<SearchInput
							value={search}
							onChange={onSearchChange}
							placeholder={m.user_downloads_search_placeholder()}
							ariaLabel={m.user_downloads_search_label()}
						/>
					</div>
					<div className="flex min-w-40 flex-1 flex-col gap-1.5">
						<span className="text-muted-foreground text-xs font-semibold">{m.common_status()}</span>
						<Select value={params.status ?? "all"} onValueChange={(value) => onParamsChange({ status: parseStatus(value), page: 1 })}>
							<SelectTrigger aria-label={m.user_downloads_filter_status()} density="compact">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{STATUS_OPTIONS.map((option) => (
									<SelectItem key={option.value} value={option.value ?? "all"}>
										{option.label()}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="flex min-w-40 flex-1 flex-col gap-1.5">
						<span className="text-muted-foreground text-xs font-semibold">{m.common_type_word()}</span>
						<Select value={params.type ?? "all"} onValueChange={(value) => onParamsChange({ type: parseType(value), page: 1 })}>
							<SelectTrigger aria-label={m.user_downloads_filter_type()} density="compact">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">{m.common_all()}</SelectItem>
								<SelectItem value="series">{m.common_series_word()}</SelectItem>
								<SelectItem value="movie">{m.common_movie_word()}</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<div className="flex min-w-40 flex-1 flex-col gap-1.5">
						<span className="text-muted-foreground text-xs font-semibold">{m.user_downloads_sort_label()}</span>
						<Select value={sortValue} onValueChange={(value) => onParamsChange({ ...splitSort(value), page: 1 })}>
							<SelectTrigger aria-label={m.user_downloads_sort_label()} density="compact">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{SORT_OPTIONS.map((option) => (
									<SelectItem key={option.value} value={option.value}>
										{option.label()}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				</div>

				<div className="border-border/60 flex flex-col gap-1 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-2">
						<Wifi className="text-muted-foreground size-4" aria-hidden="true" />
						<Label htmlFor="downloads-wifi-only" className="cursor-pointer">
							{m.user_downloads_wifi_only()}
						</Label>
						<Switch
							id="downloads-wifi-only"
							aria-label={m.user_downloads_wifi_only()}
							checked={wifiOnly}
							onCheckedChange={onWifiOnlyChange}
						/>
					</div>
					<p className="text-muted-foreground text-xs">{m.user_downloads_wifi_only_note()}</p>
				</div>
			</div>
		</Card>
	);
}
