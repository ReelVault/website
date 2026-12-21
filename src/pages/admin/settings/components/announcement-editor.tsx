import type { AdminUpdateAnnouncement, Announcement, AnnouncementLevel } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { useAdminAnnouncement } from "@/client/hooks/use-admin-announcement";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { detach } from "@/lib/detach";
import { EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { isValidAnnouncementLink } from "@/utils/announcement-link";

interface FormValues {
	title: string;
	message: string;
	link: string;
	level: AnnouncementLevel;
	active: boolean;
}

type Controller = ReturnType<typeof useAdminAnnouncement>;

const LEVELS: readonly AnnouncementLevel[] = ["info", "warning", "critical"];

function isAnnouncementLevel(value: string): value is AnnouncementLevel {
	return LEVELS.some((level) => level === value);
}

const LEVEL_MESSAGE: Record<AnnouncementLevel, () => string> = {
	info: m.announcement_level_info,
	warning: m.announcement_level_warning,
	critical: m.announcement_level_critical,
};

const EMPTY_VALUES: FormValues = { title: "", message: "", link: "", level: "info", active: false };

/** The full error-message catalog loads only when a save actually fails. */
async function loadSdkErrorMessage() {
	try {
		return await import("@/client/sdk-error-message");
	} catch {
		return null;
	}
}

function sameFormValues(left: FormValues, right: FormValues): boolean {
	return (
		left.title === right.title &&
		left.message === right.message &&
		left.link === right.link &&
		left.level === right.level &&
		left.active === right.active
	);
}

function toFormValues(announcement: Announcement | null): FormValues {
	if (!announcement) return EMPTY_VALUES;

	return {
		title: announcement.title,
		message: announcement.message,
		link: announcement.link ?? "",
		level: announcement.level,
		active: announcement.active,
	};
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

/** Mirrors the SDK bounds and the server's link rule before a request is sent. */
function validate(values: FormValues): FieldErrors {
	const errors: FieldErrors = {};
	const title = values.title.trim();
	const message = values.message.trim();
	const link = values.link.trim();

	if (title.length === 0) errors.title = m.admin_announcement_title_required();
	else if (title.length > 200) errors.title = m.admin_announcement_title_too_long();

	if (message.length === 0) errors.message = m.admin_announcement_message_required();
	else if (message.length > 2000) errors.message = m.admin_announcement_message_too_long();

	if (link.length > 2048) errors.link = m.admin_announcement_link_too_long();
	else if (values.link !== "" && !isValidAnnouncementLink(values.link)) errors.link = m.announcement_invalid_link();

	if (!LEVELS.includes(values.level)) errors.level = m.announcement_invalid_level();

	return errors;
}

/** Admin editor for the single server-owned banner. An active switch is part of the saved payload. */
export function AnnouncementEditor() {
	const controller = useAdminAnnouncement();

	if (controller.isLoading) return <AppLoadingState />;
	if (controller.error && !controller.hasData) {
		return <AppErrorState error={controller.error} onRetry={() => detach(controller.refetch())} />;
	}

	// No remount key on updatedAt: the form itself decides whether a server
	// change re-seeds it (clean) or preserves unsaved edits (dirty). A failed
	// refetch with the announcement cached keeps the form (and its draft)
	// mounted under a retry banner instead of swapping it for the error.
	return (
		<div className="flex flex-col gap-4">
			{controller.error && <EditorMessage message={m.admin_announcement_failed_to_fetch()} onRetry={() => detach(controller.refetch())} />}
			<AnnouncementForm controller={controller} />
		</div>
	);
}

function AnnouncementForm({ controller }: { controller: Controller }) {
	const { announcement, update, remove } = controller;
	const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
	const [submitError, setSubmitError] = useState<string | null>(null);
	const id = useId();
	// The last synced server values: the baseline both the clean re-seed and
	// the unsaved-changes guard diff against. State (not a ref) so a baseline
	// change after our own save re-evaluates dirty-ness without a form event.
	const [syncedValues, setSyncedValues] = useState(() => toFormValues(announcement));
	const lastUpdatedAtRef = useRef(announcement?.updatedAt ?? "new");

	const form = useForm({
		defaultValues: toFormValues(announcement),
		onSubmit: async ({ value }) => {
			const errors = validate(value);
			setFieldErrors(errors);
			if (Object.keys(errors).length > 0) return;

			setSubmitError(null);
			const body = {
				title: value.title.trim(),
				message: value.message.trim(),
				link: value.link.trim() === "" ? null : value.link.trim(),
				level: value.level,
				active: value.active,
			};

			try {
				// The single banner is upserted by the update route: it creates it when none exists.
				await update.mutateAsync(body satisfies AdminUpdateAnnouncement);
				// The form values at submit are the new sync baseline — not the
				// trimmed body: the fields keep their untrimmed text, so a
				// trailing space must not read as an unsaved change (or block
				// the next clean re-seed) after our own save.
				setSyncedValues({ ...value });
			} catch (saveError) {
				const mod = await loadSdkErrorMessage();
				setSubmitError(mod?.getSdkErrorMessage(saveError) ?? m.toast_announcement_save_error());
			}
		},
	});

	// A new updatedAt means the server announcement changed (another admin
	// saved, or our own save landed). Re-seed only a clean form — one whose
	// values still match the last synced server values — so unsaved edits
	// survive an external change, mirroring the other settings forms.
	useEffect(() => {
		const updatedAt = announcement?.updatedAt ?? "new";
		if (lastUpdatedAtRef.current === updatedAt) return;
		lastUpdatedAtRef.current = updatedAt;
		const serverValues = toFormValues(announcement);
		const isClean = sameFormValues(form.state.values, syncedValues);
		setSyncedValues(serverValues);
		if (isClean) form.reset(serverValues);
	}, [announcement, form, syncedValues]);

	const [hasChanges, setHasChanges] = useState(false);
	useEffect(() => {
		const syncHasChanges = () => setHasChanges(!sameFormValues(form.state.values, syncedValues));
		syncHasChanges();
		const subscription = form.store.subscribe(syncHasChanges);

		return () => subscription.unsubscribe();
	}, [form, syncedValues]);

	// Unsaved edits: closing the tab asks the browser, leaving the page asks in the dialog below.
	const { leaveRequested, answerLeave } = useUnsavedChangesGuard(hasChanges);

	// A corrected field stops showing its submit-time error immediately,
	// instead of until the next submit.
	const clearFieldError = (name: "title" | "message" | "link") =>
		setFieldErrors((previous) => (previous[name] ? { ...previous, [name]: undefined } : previous));

	const isSaving = update.isPending;

	return (
		<form
			className="flex max-w-2xl flex-col gap-4"
			onSubmit={(event) => {
				event.preventDefault();
				detach(form.handleSubmit());
			}}
		>
			<p className="text-muted-foreground text-sm">{m.admin_announcement_description()}</p>

			<div className="flex flex-col gap-1.5">
				<Label htmlFor={`${id}-title`}>{m.admin_announcement_title()}</Label>
				<form.Field name="title">
					{(field) => (
						<Input
							id={`${id}-title`}
							value={field.state.value}
							onChange={(event) => {
								field.handleChange(event.target.value);
								clearFieldError("title");
							}}
							aria-invalid={fieldErrors.title !== undefined}
							aria-describedby={fieldErrors.title ? `${id}-title-error` : undefined}
						/>
					)}
				</form.Field>
				{fieldErrors.title && (
					<p id={`${id}-title-error`} role="alert" className="text-destructive text-xs">
						{fieldErrors.title}
					</p>
				)}
			</div>

			<div className="flex flex-col gap-1.5">
				<Label htmlFor={`${id}-message`}>{m.admin_announcement_message()}</Label>
				<form.Field name="message">
					{(field) => (
						<Textarea
							id={`${id}-message`}
							value={field.state.value}
							onChange={(event) => {
								field.handleChange(event.target.value);
								clearFieldError("message");
							}}
							aria-invalid={fieldErrors.message !== undefined}
							aria-describedby={fieldErrors.message ? `${id}-message-error` : undefined}
						/>
					)}
				</form.Field>
				{fieldErrors.message && (
					<p id={`${id}-message-error`} role="alert" className="text-destructive text-xs">
						{fieldErrors.message}
					</p>
				)}
			</div>

			<div className="flex flex-col gap-1.5">
				<Label htmlFor={`${id}-link`}>{m.admin_announcement_link()}</Label>
				<form.Field name="link">
					{(field) => (
						<Input
							id={`${id}-link`}
							inputMode="url"
							value={field.state.value}
							onChange={(event) => {
								field.handleChange(event.target.value);
								clearFieldError("link");
							}}
							aria-invalid={fieldErrors.link !== undefined}
							aria-describedby={fieldErrors.link ? `${id}-link-error` : undefined}
						/>
					)}
				</form.Field>
				{fieldErrors.link && (
					<p id={`${id}-link-error`} role="alert" className="text-destructive text-xs">
						{fieldErrors.link}
					</p>
				)}
			</div>

			<div className="flex flex-col gap-1.5">
				<Label>{m.admin_announcement_level()}</Label>
				<form.Field name="level">
					{(field) => (
						<Select
							value={field.state.value}
							onValueChange={(value) => {
								if (value !== null && isAnnouncementLevel(value)) field.handleChange(value);
							}}
						>
							<SelectTrigger aria-label={m.admin_announcement_level()}>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{LEVELS.map((level) => (
									<SelectItem key={level} value={level}>
										{LEVEL_MESSAGE[level]()}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
				</form.Field>
				{fieldErrors.level && (
					<p role="alert" className="text-destructive text-xs">
						{fieldErrors.level}
					</p>
				)}
			</div>

			<div className="flex items-center gap-3">
				<form.Field name="active">
					{(field) => (
						<Switch
							id={`${id}-active`}
							checked={field.state.value}
							onCheckedChange={(checked) => field.handleChange(checked)}
							aria-label={m.admin_announcement_active()}
						/>
					)}
				</form.Field>
				<Label htmlFor={`${id}-active`}>{m.admin_announcement_active()}</Label>
			</div>

			{submitError && (
				<p role="alert" className="text-destructive text-sm">
					{submitError}
				</p>
			)}

			<div className="flex flex-wrap items-center gap-2">
				<Button type="submit" disabled={isSaving || !hasChanges}>
					{m.admin_announcement_save()}
				</Button>
				{announcement && (
					<ConfirmAction
						trigger={
							<Button type="button" variant="destructive-outline" disabled={remove.isPending}>
								<Trash2 className="size-4" />
								{m.admin_announcement_delete()}
							</Button>
						}
						title={m.admin_announcement_delete_confirm()}
						description={m.admin_announcement_delete_confirm_description()}
						confirmLabel={m.admin_announcement_delete()}
						onConfirm={() => remove.mutateAsync()}
					/>
				)}
			</div>
			<UnsavedChangesDialog open={leaveRequested} onAnswer={answerLeave} />
		</form>
	);
}
