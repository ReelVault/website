import { FileText } from "lucide-react";
import { useState } from "react";
import type { useAdminSubtitle } from "@/client/hooks/use-admin-subtitles";
import { useAdminUpdateSubtitle } from "@/client/hooks/use-admin-subtitles";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

type Subtitle = NonNullable<ReturnType<typeof useAdminSubtitle>["data"]>;

interface SubtitleEditFormProps {
	subtitle: Subtitle;
	onSaved: () => void;
	onCancel: () => void;
}

/** Metadata editor for the subtitle detail page; the mutation owns errors and toasts. */
export function SubtitleEditForm({ subtitle, onSaved, onCancel }: SubtitleEditFormProps) {
	const updateMutation = useAdminUpdateSubtitle();
	const [label, setLabel] = useState(subtitle.label ?? "");
	const [language, setLanguage] = useState(subtitle.language);
	const [isDefault, setIsDefault] = useState(subtitle.isDefault);
	const [isForced, setIsForced] = useState(subtitle.isForced);

	const handleSave = () => {
		detach(async () => {
			await updateMutation.mutateAsync({
				id: subtitle.id,
				body: { label: label || undefined, language, isDefault, isForced },
			});
			onSaved();
		});
	};

	return (
		<form
			className="flex flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault();
				handleSave();
			}}
		>
			<AdminFormSection title={m.admin_subtitles_edit_metadata()} description={m.admin_subtitles_page_description()} icon={FileText}>
				<div className="flex flex-col gap-2">
					<Label htmlFor="subtitle-label">{m.admin_subtitles_label()}</Label>
					<Input
						id="subtitle-label"
						value={label}
						onChange={(event) => setLabel(event.target.value)}
						placeholder={m.admin_subtitles_label_placeholder()}
					/>
				</div>

				<div className="flex flex-col gap-2">
					<Label htmlFor="subtitle-language">{m.admin_subtitles_language()}</Label>
					<Input
						id="subtitle-language"
						value={language}
						onChange={(event) => setLanguage(event.target.value)}
						placeholder={m.admin_subtitles_language_placeholder()}
					/>
				</div>

				<div className="border-border/60 bg-muted/20 flex items-center justify-between rounded-lg border p-3">
					<Label htmlFor="subtitle-default">{m.admin_subtitles_default()}</Label>
					<Switch id="subtitle-default" checked={isDefault} onCheckedChange={setIsDefault} />
				</div>

				<div className="border-border/60 bg-muted/20 flex items-center justify-between rounded-lg border p-3">
					<Label htmlFor="subtitle-forced">{m.admin_subtitles_forced_force()}</Label>
					<Switch id="subtitle-forced" checked={isForced} onCheckedChange={setIsForced} />
				</div>
			</AdminFormSection>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<AsyncButton type="submit" isPending={updateMutation.isPending} pendingLabel={m.common_saving_dots()}>
					{m.common_save()}
				</AsyncButton>
			</AdminStickyActions>
		</form>
	);
}
