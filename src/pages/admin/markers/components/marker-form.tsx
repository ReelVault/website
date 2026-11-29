import type { MediaMarker, MediaMarkerType } from "@reelvault/sdk";
import { Bookmark } from "lucide-react";
import { useId, useState } from "react";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

export interface MarkerFormData {
	mediaFileId: string;
	type: MediaMarkerType;
	startSeconds: number;
	endSeconds: number;
	label?: string;
}

interface MarkerFormProps {
	editingMarker: MediaMarker | null;
	isPending: boolean;
	onSubmit: (data: MarkerFormData) => void;
	onCancel: () => void;
}

export function MarkerForm({ editingMarker, isPending, onSubmit, onCancel }: MarkerFormProps) {
	const isCreating = !editingMarker;
	const id = useId();

	const [formData, setFormData] = useState<MarkerFormData>({
		mediaFileId: editingMarker?.mediaFileId ?? "",
		type: editingMarker?.type ?? "intro",
		startSeconds: editingMarker?.startSeconds ?? 0,
		endSeconds: editingMarker?.endSeconds ?? 0,
		label: editingMarker?.label ?? "",
	});
	// Validate on submit; keep inline errors visible from the first failed attempt.
	const [showErrors, setShowErrors] = useState(false);

	const effectiveEnd = formData.type === "highlight" ? formData.startSeconds : formData.endSeconds;
	const hasRangeError = formData.type !== "highlight" && effectiveEnd <= formData.startSeconds;

	const handleSubmit = () => {
		if (!formData.mediaFileId.trim()) {
			toast.error(m.admin_markers_media_file_id_required());

			return;
		}

		if (hasRangeError) {
			setShowErrors(true);
			toast.error(m.admin_markers_end_after_start());

			return;
		}

		const trimmedLabel = formData.label?.trim();
		onSubmit({
			mediaFileId: formData.mediaFileId.trim(),
			type: formData.type,
			startSeconds: formData.startSeconds,
			endSeconds: effectiveEnd,
			label: trimmedLabel && trimmedLabel.length > 0 ? trimmedLabel : undefined,
		});
	};

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				handleSubmit();
			}}
			className="flex min-w-0 flex-col gap-5"
		>
			<AdminFormSection
				title={isCreating ? m.admin_markers_add() : m.admin_markers_editing()}
				description={isCreating ? m.admin_markers_new_marker_params() : m.admin_markers_edit_segment_params()}
				icon={Bookmark}
			>
				<div className="flex flex-col gap-1.5">
					<Label htmlFor={`${id}-media-file`} size="xs">
						{m.admin_markers_media_file_id()}
					</Label>
					<Input
						id={`${id}-media-file`}
						placeholder={m.admin_markers_id_placeholder()}
						value={formData.mediaFileId}
						onChange={(e) => setFormData((prev) => ({ ...prev, mediaFileId: e.target.value }))}
						disabled={!isCreating}
						font="mono"
						required
					/>
				</div>

				<div className="flex flex-col gap-1.5">
					<Label htmlFor={`${id}-type`} size="xs">
						{m.admin_markers_filter_type()}
					</Label>
					<Select value={formData.type} onValueChange={(val) => val && setFormData((prev) => ({ ...prev, type: val }))}>
						<SelectTrigger id={`${id}-type`}>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="intro">{m.plugins_markers_intro()}</SelectItem>
							<SelectItem value="credits">{m.plugins_markers_credits_word()}</SelectItem>
							<SelectItem value="recap">{m.plugins_community_markers_shortcut_recap()}</SelectItem>
							<SelectItem value="chapter">{m.plugins_markers_chapter()}</SelectItem>
							<SelectItem value="highlight">{m.admin_markers_highlight()}</SelectItem>
						</SelectContent>
					</Select>
				</div>

				{formData.type === "highlight" ? (
					<div className="flex flex-col gap-1.5">
						<Label htmlFor={`${id}-start`} size="xs">
							{m.plugins_markers_moment_time_seconds()}
						</Label>
						<Input
							id={`${id}-start`}
							type="number"
							step="0.1"
							min="0"
							value={formData.startSeconds}
							onChange={(e) => {
								const val = Number(e.target.value);
								setFormData((prev) => ({ ...prev, startSeconds: val, endSeconds: val }));
							}}
							font="mono"
						/>
					</div>
				) : (
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={`${id}-start`} size="xs">
								{m.plugins_markers_start_seconds()}
							</Label>
							<Input
								id={`${id}-start`}
								type="number"
								step="0.1"
								min="0"
								value={formData.startSeconds}
								aria-invalid={showErrors && hasRangeError}
								onChange={(e) => setFormData((prev) => ({ ...prev, startSeconds: Number(e.target.value) }))}
								font="mono"
							/>
						</div>
						<div className="flex flex-col gap-1.5">
							<Label htmlFor={`${id}-end`} size="xs">
								{m.plugins_markers_end_seconds()}
							</Label>
							<Input
								id={`${id}-end`}
								type="number"
								step="0.1"
								min="0"
								value={formData.endSeconds}
								aria-invalid={showErrors && hasRangeError}
								onChange={(e) => setFormData((prev) => ({ ...prev, endSeconds: Number(e.target.value) }))}
								font="mono"
							/>
							{showErrors && hasRangeError && (
								<p role="alert" className="text-destructive text-xs">
									{m.admin_markers_end_after_start()}
								</p>
							)}
						</div>
					</div>
				)}

				<div className="flex flex-col gap-1.5">
					<Label htmlFor={`${id}-label`} size="xs">
						{m.plugins_markers_optional_description()}
					</Label>
					<Input
						id={`${id}-label`}
						placeholder={m.admin_markers_example_hint()}
						value={formData.label}
						onChange={(e) => setFormData((prev) => ({ ...prev, label: e.target.value }))}
						maxLength={100}
					/>
				</div>
			</AdminFormSection>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<AsyncButton type="submit" isPending={isPending} pendingLabel={m.common_saving_dots()}>
					{m.admin_markers_save()}
				</AsyncButton>
			</AdminStickyActions>
		</form>
	);
}
