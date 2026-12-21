import type { ProgressTransferBody } from "@reelvault/sdk/client";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { ArrowRightLeft } from "lucide-react";
import { type ReactNode, useState } from "react";

import { adminMetadataQueryOptions } from "@/client/hooks/use-admin-metadata";
import { useAdminProgressTransfer } from "@/client/hooks/use-admin-progress-transfer";
import { useAdminUserProfiles } from "@/client/hooks/use-admin-user-profiles";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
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

/** True when both bodies name the same transfer, field by field. */
function isSameTransferBody(a: ProgressTransferBody, b: ProgressTransferBody): boolean {
	return (
		a.sourceProfileId === b.sourceProfileId && a.targetProfileId === b.targetProfileId && a.metadataId === b.metadataId && a.mode === b.mode
	);
}

/** Loading, failure and too-few-profiles states; the form renders only once two profiles are confirmed. */
function ProfilesGate({
	profilesLoading,
	profilesError,
	profilesHasData,
	onRetryProfiles,
	profilesCount,
	userId,
	children,
}: {
	profilesLoading: boolean;
	profilesError: Error | null;
	profilesHasData: boolean;
	onRetryProfiles: () => void;
	profilesCount: number;
	userId: string;
	children: ReactNode;
}) {
	if (profilesLoading) return <AppLoadingState />;
	// Cached profiles keep the form usable when a refetch fails; the full
	// error state is only for a read that never produced data.
	if (profilesError && !profilesHasData)
		return <AppErrorState title={m.admin_users_failed_to_fetch_profiles()} error={profilesError} onRetry={onRetryProfiles} />;
	if (profilesCount < 2) {
		return (
			<AdminInfoPanel title={m.admin_users_transfer_requires_profiles()} defaultOpen>
				<Button nativeButton={false} render={<Link to="/admin/users/$id/profiles/new" params={{ id: userId }} />}>
					{m.admin_users_create_profile()}
				</Button>
			</AdminInfoPanel>
		);
	}

	return <>{children}</>;
}

/** Full-page progress transfer: the form stays editable while the preview is read-only. */
export default function ProgressTransferPage() {
	const { id } = useParams({ from: "/admin/users/$id_/progress-transfer" });
	const navigate = useNavigate();
	const {
		profiles,
		hasData: profilesHasData,
		isLoading: profilesLoading,
		error: profilesError,
		refetch: refetchProfiles,
	} = useAdminUserProfiles(id);
	const [sourceOverride, setSourceOverride] = useState("");
	const [targetOverride, setTargetOverride] = useState("");
	const [seriesOverride, setSeriesOverride] = useState("");
	const [search, setSearch] = useState("");
	const [mode, setMode] = useState<"copy" | "move">("copy");
	const [previewedBody, setPreviewedBody] = useState<ProgressTransferBody | null>(null);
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
	const body: ProgressTransferBody = { sourceProfileId, targetProfileId, metadataId, mode };
	const preview = previewMutation.data;
	const canPreview = profiles.length >= 2 && Boolean(metadataId) && sourceProfileId !== targetProfileId;
	// The preview belongs to the body it was taken for. The derived fallbacks
	// above can change on a refetch without any local handler firing, so the
	// preview is matched against the current body instead of trusting resets.
	const previewMatchesBody = previewedBody !== null && isSameTransferBody(previewedBody, body);

	const goToAccount = () => detach(navigate({ to: "/admin/users/$id", params: { id } }));

	// A changed selection invalidates the last preview; its counts belong to the previous body.
	const clearPreview = () => {
		previewMutation.reset();
		setPreviewedBody(null);
	};
	const changeMode = (next: "copy" | "move") => {
		setMode(next);
		clearPreview();
	};

	const applyTransfer = async () => {
		if (!previewedBody) return;

		await transferMutation.mutateAsync(previewedBody);
		goToAccount();
	};

	return (
		<AdminEditorPage
			backTo="/admin/users/$id"
			backLabel={m.admin_users_back_to_account()}
			backParams={{ id }}
			title={m.admin_users_transfer_progress_title()}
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
			<ProfilesGate
				profilesLoading={profilesLoading}
				profilesError={profilesError}
				profilesHasData={profilesHasData}
				onRetryProfiles={() => detach(refetchProfiles())}
				profilesCount={profiles.length}
				userId={id}
			>
				<AdminFormSection title={m.admin_users_transfer_options_title()} icon={ArrowRightLeft}>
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
						{seriesQuery.isSuccess && series.length === 0 && (
							<p className="text-muted-foreground text-xs">{m.admin_users_transfer_series_empty()}</p>
						)}
						{seriesQuery.isError && (
							<div className="flex items-center gap-2">
								<p className="text-destructive text-xs">{m.admin_metadata_failed_to_fetch()}</p>
								<Button type="button" variant="outline" size="sm" onClick={() => detach(seriesQuery.refetch())}>
									{m.common_try_again()}
								</Button>
							</div>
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

				<AdminSection title={m.admin_users_transfer_preview_title()}>
					<AsyncButton
						type="button"
						variant="outline"
						isPending={previewMutation.isPending}
						pendingLabel={m.admin_users_transfer_previewing()}
						disabled={!canPreview}
						onClick={() => {
							setPreviewedBody(body);
							previewMutation.mutate(body);
						}}
					>
						{m.admin_users_transfer_preview()}
					</AsyncButton>

					{preview && previewMatchesBody && (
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
			</ProfilesGate>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={goToAccount}>
					{m.common_cancel()}
				</Button>
			</AdminStickyActions>
		</AdminEditorPage>
	);
}
