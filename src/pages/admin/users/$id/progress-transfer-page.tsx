import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowRightLeft } from "lucide-react";
import { useState } from "react";
import { adminMetadataQueryOptions } from "@/client/hooks/use-admin-metadata";
import { useAdminProgressTransfer } from "@/client/hooks/use-admin-progress-transfer";
import { useAdminUserProfiles } from "@/client/hooks/use-admin-user-profiles";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebounce } from "@/hooks/use-debounce";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminEditorPage, AdminFormSection, AdminInfoPanel, AdminSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { ProgressTransferCountsGrid } from "./components/progress-transfer-counts-grid";

const SERIES_PAGE_SIZE = 50;

/** A cleared select returns an empty override, which falls back to the first usable option. */
function chosen(override: string, fallback: string): string {
	return override !== "" ? override : fallback;
}

/** Full-page progress transfer: the form stays editable while the preview is read-only. */
export default function ProgressTransferPage() {
	const { id } = useParams({ from: "/admin/users/$id_/progress-transfer" });
	const navigate = useNavigate();
	const { profiles } = useAdminUserProfiles(id);
	const [sourceOverride, setSourceOverride] = useState("");
	const [targetOverride, setTargetOverride] = useState("");
	const [seriesOverride, setSeriesOverride] = useState("");
	const [search, setSearch] = useState("");
	const [mode, setMode] = useState<"copy" | "move">("copy");
	const debouncedSearch = useDebounce({ value: search });
	const { previewMutation, transferMutation } = useAdminProgressTransfer(id);
	usePageTitle(m.admin_users_transfer_progress_title());

	const seriesQuery = useQuery({
		...adminMetadataQueryOptions({ page: 1, pageSize: SERIES_PAGE_SIZE, search: debouncedSearch, type: "tv_show" }),
	});

	const sourceProfileId = chosen(sourceOverride, profiles[0]?.id ?? "");
	const targetProfileId = chosen(targetOverride, profiles.find((profile) => profile.id !== sourceProfileId)?.id ?? "");
	const series = seriesQuery.data?.data ?? [];
	const metadataId = chosen(seriesOverride, series[0]?.id ?? "");
	const body = { sourceProfileId, targetProfileId, metadataId, mode };
	const preview = previewMutation.data;
	const canPreview = profiles.length >= 2 && Boolean(metadataId) && sourceProfileId !== targetProfileId;

	const goToAccount = () => detach(navigate({ to: "/admin/users/$id", params: { id } }));

	// A changed selection invalidates the last preview; its counts belong to the previous body.
	const clearPreview = () => previewMutation.reset();
	const changeMode = (next: "copy" | "move") => {
		setMode(next);
		clearPreview();
	};

	const applyTransfer = async () => {
		await transferMutation.mutateAsync(body);
		goToAccount();
	};

	return (
		<AdminEditorPage
			backTo="/admin/users/$id"
			backLabel={m.admin_users_back_to_account()}
			backParams={{ id }}
			icon={ArrowRightLeft}
			eyebrow={m.admin_users_accounts()}
			title={m.admin_users_transfer_progress_title()}
			description={m.admin_users_transfer_progress_description()}
			aside={
				<AdminInfoPanel
					title={m.admin_users_transfer_collision_rule()}
					description={m.admin_users_transfer_progress_description()}
					defaultOpen
				>
					<p className="text-muted-foreground text-xs leading-relaxed">{m.admin_users_transfer_audit_note()}</p>
				</AdminInfoPanel>
			}
		>
			{profiles.length < 2 ? (
				<AdminInfoPanel title={m.admin_users_transfer_requires_profiles()} defaultOpen>
					<Button nativeButton={false} render={<Link to="/admin/users/$id/profiles/new" params={{ id }} />}>
						{m.admin_users_create_profile()}
					</Button>
				</AdminInfoPanel>
			) : (
				<>
					<AdminFormSection
						title={m.admin_users_transfer_options_title()}
						description={m.admin_users_transfer_options_desc()}
						icon={ArrowRightLeft}
					>
						<div className="grid gap-3 sm:grid-cols-2">
							<Field className="gap-2">
								<FieldLabel htmlFor="transfer-source">{m.admin_users_transfer_source_profile()}</FieldLabel>
								<Select
									value={sourceProfileId}
									onValueChange={(value) => {
										setSourceOverride(value ?? "");
										clearPreview();
									}}
								>
									<SelectTrigger id="transfer-source" aria-label={m.admin_users_transfer_source_profile()}>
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
								<FieldLabel htmlFor="transfer-target">{m.admin_users_transfer_target_profile()}</FieldLabel>
								<Select
									value={targetProfileId}
									onValueChange={(value) => {
										setTargetOverride(value ?? "");
										clearPreview();
									}}
								>
									<SelectTrigger id="transfer-target" aria-label={m.admin_users_transfer_target_profile()}>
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
							<FieldLabel htmlFor="transfer-series-search">{m.admin_users_transfer_series()}</FieldLabel>
							<SearchInput
								id="transfer-series-search"
								value={search}
								onChange={(value) => {
									setSearch(value);
									setSeriesOverride("");
									clearPreview();
								}}
								placeholder={m.admin_users_transfer_series_search()}
								ariaLabel={m.admin_users_transfer_series_search()}
								tone="muted"
							/>
							<Select
								value={metadataId}
								onValueChange={(value) => {
									setSeriesOverride(value ?? "");
									clearPreview();
								}}
							>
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
									onChange={() => changeMode("copy")}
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
									onChange={() => changeMode("move")}
									className="mt-1"
								/>
								<span className="flex flex-col">
									<span className="text-sm font-medium">{m.admin_users_transfer_mode_move()}</span>
									<span className="text-muted-foreground text-xs">{m.admin_users_transfer_mode_move_hint()}</span>
								</span>
							</label>
						</fieldset>
					</AdminFormSection>

					<AdminSection title={m.admin_users_transfer_preview_title()} description={m.admin_users_transfer_preview_desc()}>
						<AsyncButton
							type="button"
							variant="outline"
							isPending={previewMutation.isPending}
							pendingLabel={m.admin_users_transfer_previewing()}
							disabled={!canPreview}
							onClick={() => previewMutation.mutate(body)}
						>
							{m.admin_users_transfer_preview()}
						</AsyncButton>

						{preview && (
							<Card padding="compact" className="gap-3">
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
							</Card>
						)}
					</AdminSection>
				</>
			)}

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={goToAccount}>
					{m.common_cancel()}
				</Button>
			</AdminStickyActions>
		</AdminEditorPage>
	);
}
