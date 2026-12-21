import type React from "react";
import { useId, useState } from "react";

import { useUploadSubtitle } from "@/client/hooks/use-admin-subtitles";
import { FormValidationHint } from "@/components/form-validation-hint";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useNativeValidationHint } from "@/hooks/use-native-validation-hint";
import { m } from "@/paraglide/messages";

import { SUBTITLE_UPLOAD_EXTENSIONS, subtitleUploadFileError } from "./subtitle-upload-file";

/** Stores an SRT, WebVTT or ASS file as a subtitle track of this media file; the form closes once the track is saved. */
export function MediaFileSubtitleUploadForm({ mediaFileId, onUploaded }: { mediaFileId: string; onUploaded: () => void }) {
	const [language, setLanguage] = useState("");
	const [label, setLabel] = useState("");
	const [file, setFile] = useState<File | null>(null);
	const [fileError, setFileError] = useState<"type" | "size" | null>(null);
	const languageId = useId();
	const labelId = useId();
	const uploadSubtitle = useUploadSubtitle(mediaFileId);
	const { hint, formProps } = useNativeValidationHint();
	const canSubmit = file !== null && language.trim().length >= 2 && !uploadSubtitle.isPending;

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!(file && canSubmit)) return;

		uploadSubtitle.mutate({ language: language.trim(), label: label.trim() || undefined, file }, { onSuccess: onUploaded });
	};

	return (
		<Card variant="muted" padding="dense">
			<form onSubmit={handleSubmit} {...formProps} className="flex flex-col gap-3">
				<FormValidationHint hint={hint} />
				<div className="grid gap-3 sm:grid-cols-2">
					<label htmlFor={languageId} className="flex flex-col gap-1.5 text-xs">
						<span className="text-muted-foreground">{m.admin_media_upload_subtitle_language()}</span>
						<Input
							id={languageId}
							value={language}
							minLength={2}
							maxLength={16}
							required
							onChange={(event) => setLanguage(event.currentTarget.value)}
						/>
					</label>
					<label htmlFor={labelId} className="flex flex-col gap-1.5 text-xs">
						<span className="text-muted-foreground">{m.admin_media_upload_subtitle_label()}</span>
						<Input id={labelId} value={label} maxLength={100} onChange={(event) => setLabel(event.currentTarget.value)} />
					</label>
				</div>
				<label className="flex flex-col gap-1.5 text-xs">
					<span className="text-muted-foreground">{m.admin_media_upload_subtitle_file()}</span>
					<input
						type="file"
						accept={SUBTITLE_UPLOAD_EXTENSIONS.join(",")}
						aria-invalid={fileError !== null}
						className="file:bg-muted file:text-foreground text-xs file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-1.5"
						onChange={(event) => {
							const next = event.currentTarget.files?.[0] ?? null;
							const error = next === null ? null : subtitleUploadFileError(next);
							setFileError(error);
							setFile(error === null ? next : null);
						}}
					/>
					{fileError && (
						<FieldError>
							{fileError === "type" ? m.admin_media_upload_subtitle_error_type() : m.admin_media_upload_subtitle_error_size()}
						</FieldError>
					)}
				</label>
				<div className="flex justify-end">
					<Button type="submit" size="sm" disabled={!canSubmit}>
						{m.admin_media_upload_subtitle_submit()}
					</Button>
				</div>
			</form>
		</Card>
	);
}
