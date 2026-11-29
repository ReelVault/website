import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft } from "lucide-react";
import { useState } from "react";
import type { ProgressTransferCounts } from "@/client/admin-progress-transfer-api";
import { adminMetadataQueryOptions } from "@/client/hooks/use-admin-metadata";
import { useAdminProgressTransfer } from "@/client/hooks/use-admin-progress-transfer";
import type { AdminUserProfile } from "@/client/hooks/use-admin-user-profiles";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

const SERIES_PAGE_SIZE = 50;

/** A cleared select returns an empty override, which falls back to the first usable option. */
function chosen(override: string, fallback: string): string {
	return override !== "" ? override : fallback;
}

interface ProgressTransferDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	userId: string;
	profiles: AdminUserProfile[];
}

/** The counts are a server fact: preview and applied result share the same shape. */
export function ProgressTransferCountsGrid({ counts }: { counts: ProgressTransferCounts }) {
	const rows = [
		{ label: m.admin_users_transfer_count_progress_copied(), value: counts.progressCopied },
		{ label: m.admin_users_transfer_count_progress_updated(), value: counts.progressUpdated },
		{ label: m.admin_users_transfer_count_progress_skipped(), value: counts.progressSkipped },
		{ label: m.admin_users_transfer_count_history_copied(), value: counts.historyCopied },
		{ label: m.admin_users_transfer_count_history_updated(), value: counts.historyUpdated },
		{ label: m.admin_users_transfer_count_history_skipped(), value: counts.historySkipped },
		{ label: m.admin_users_transfer_count_source_progress_deleted(), value: counts.sourceProgressDeleted },
		{ label: m.admin_users_transfer_count_source_history_deleted(), value: counts.sourceHistoryDeleted },
	];

	return (
		<dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{rows.map((row) => (
				<div key={row.label} className="border-border/70 bg-muted/30 flex flex-col gap-0.5 rounded-lg border p-2.5">
					<dt className="text-muted-foreground text-xs">{row.label}</dt>
					<dd className="text-foreground font-mono text-sm font-semibold">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

export function ProgressTransferDialog({ open, onOpenChange, userId, profiles }: ProgressTransferDialogProps) {
	const [sourceOverride, setSourceOverride] = useState("");
	const [targetOverride, setTargetOverride] = useState("");
	const [seriesOverride, setSeriesOverride] = useState("");
	const [search, setSearch] = useState("");
	const [mode, setMode] = useState<"copy" | "move">("copy");
	const debouncedSearch = useDebounce({ value: search });
	const { previewMutation, transferMutation } = useAdminProgressTransfer(userId);

	const seriesQuery = useQuery({
		...adminMetadataQueryOptions({ page: 1, pageSize: SERIES_PAGE_SIZE, search: debouncedSearch, type: "tv_show" }),
		enabled: open,
	});

	const sourceProfileId = chosen(sourceOverride, profiles[0]?.id ?? "");
	const targetProfileId = chosen(targetOverride, profiles.find((profile) => profile.id !== sourceProfileId)?.id ?? "");
	const series = seriesQuery.data?.data ?? [];
	const metadataId = chosen(seriesOverride, series[0]?.id ?? "");
	const body = { sourceProfileId, targetProfileId, metadataId, mode };
	const preview = previewMutation.data;

	const applyTransfer = async () => {
		await transferMutation.mutateAsync(body);
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader className="gap-1.5">
					<DialogTitle>{m.admin_users_transfer_progress_title()}</DialogTitle>
					<DialogDescription>{m.admin_users_transfer_progress_description()}</DialogDescription>
				</DialogHeader>

				{profiles.length < 2 ? (
					<p className="text-muted-foreground text-sm">{m.admin_users_transfer_requires_profiles()}</p>
				) : (
					<div className="flex flex-col gap-4">
						<div className="grid gap-3 sm:grid-cols-2">
							<Field className="gap-2">
								<FieldLabel>{m.admin_users_transfer_source_profile()}</FieldLabel>
								<Select value={sourceProfileId} onValueChange={(value) => setSourceOverride(value ?? "")}>
									<SelectTrigger aria-label={m.admin_users_transfer_source_profile()}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{profiles.map((profile) => (
											<SelectItem key={profile.id} value={profile.id}>
												{profile.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</Field>
							<Field className="gap-2">
								<FieldLabel>{m.admin_users_transfer_target_profile()}</FieldLabel>
								<Select value={targetProfileId} onValueChange={(value) => setTargetOverride(value ?? "")}>
									<SelectTrigger aria-label={m.admin_users_transfer_target_profile()}>
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										{profiles.map((profile) => (
											<SelectItem key={profile.id} value={profile.id} disabled={profile.id === sourceProfileId}>
												{profile.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</Field>
						</div>

						<Field className="gap-2">
							<FieldLabel>{m.admin_users_transfer_series()}</FieldLabel>
							<Input
								type="search"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value);
									setSeriesOverride("");
								}}
								placeholder={m.admin_users_transfer_series_search()}
								aria-label={m.admin_users_transfer_series_search()}
							/>
							<Select value={metadataId} onValueChange={(value) => setSeriesOverride(value ?? "")}>
								<SelectTrigger aria-label={m.admin_users_transfer_series()}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{series.map((item) => (
										<SelectItem key={item.id} value={item.id}>
											{item.title}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							{seriesQuery.isFetched && series.length === 0 && (
								<p className="text-muted-foreground text-xs">{m.admin_users_transfer_series_empty()}</p>
							)}
						</Field>

						<fieldset className="flex flex-col gap-2">
							<legend className="text-sm font-medium">{m.admin_users_transfer_mode()}</legend>
							<label className="flex items-start gap-2.5">
								<input
									type="radio"
									name="progress-transfer-mode"
									value="copy"
									checked={mode === "copy"}
									onChange={() => setMode("copy")}
									className="mt-1"
								/>
								<span className="flex flex-col">
									<span className="text-sm font-medium">{m.admin_users_transfer_mode_copy()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_users_transfer_mode_copy_hint()}</span>
								</span>
							</label>
							<label className="flex items-start gap-2.5">
								<input
									type="radio"
									name="progress-transfer-mode"
									value="move"
									checked={mode === "move"}
									onChange={() => setMode("move")}
									className="mt-1"
								/>
								<span className="flex flex-col">
									<span className="text-sm font-medium">{m.admin_users_transfer_mode_move()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_users_transfer_mode_move_hint()}</span>
								</span>
							</label>
						</fieldset>

						<AsyncButton
							type="button"
							variant="outline"
							isPending={previewMutation.isPending}
							pendingLabel={m.admin_users_transfer_previewing()}
							disabled={!metadataId || sourceProfileId === targetProfileId}
							onClick={() => previewMutation.mutate(body)}
						>
							{m.admin_users_transfer_preview()}
						</AsyncButton>

						{preview && (
							<div className="border-border/80 flex flex-col gap-3 rounded-xl border p-4">
								<p className="text-sm font-medium">{m.admin_users_transfer_preview_result()}</p>
								<p className="text-muted-foreground text-xs">{m.admin_users_transfer_collision_rule()}</p>
								<ProgressTransferCountsGrid counts={preview.counts} />
								<ConfirmAction
									trigger={
										<Button type="button" disabled={transferMutation.isPending}>
											<ArrowRightLeft className="size-3.5" />
											{m.admin_users_transfer_confirm()}
										</Button>
									}
									title={m.admin_users_transfer_confirm_title({
										from: profiles.find((profile) => profile.id === preview.sourceProfileId)?.name ?? preview.sourceProfileId,
										to: profiles.find((profile) => profile.id === preview.targetProfileId)?.name ?? preview.targetProfileId,
									})}
									description={m.admin_users_transfer_confirm_description()}
									confirmLabel={m.admin_users_transfer_confirm()}
									onConfirm={() => detach(applyTransfer())}
								/>
								<p className="text-muted-foreground text-xs">{m.admin_users_transfer_audit_note()}</p>
							</div>
						)}
					</div>
				)}
				<DialogFooter className="border-t">
					<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
						{m.common_close()}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
