import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { Upload } from "lucide-react";
import { useRef, useState } from "react";

import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AsyncButton } from "@/components/async-button";
import { LibraryIconView } from "@/components/library-icon";
import { filterLibraryIconOptions, isUploadedIcon, lucideIconValue } from "@/components/library-icon-catalog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { LIBRARY_ICON_ACCEPT, libraryIconFileError } from "./library-icon-file";
import { readAsDataUrl } from "./read-as-data-url";

type LibraryType = LibraryWithRelations["type"];

/** A picked icon image that waits in the create form until the library exists. */
export interface StagedLibraryIcon {
	file: File;
	previewUrl: string;
}

interface LibraryIconPanelProps {
	/** Stored value of the current icon; the matching built-in icon is marked. */
	selected: string | null;
	/** Receives a stored value, `lucide:<name>`. */
	onSelect: (value: string) => void;
	onPickFile: (file: File) => void;
	onReset: () => void;
	canReset: boolean;
	isUploading: boolean;
}

/** Search, icon grid, upload and reset. Separate from the popover so it can be rendered on its own. */
export function LibraryIconPanel({ selected, onSelect, onPickFile, onReset, canReset, isUploading }: LibraryIconPanelProps) {
	const [query, setQuery] = useState("");
	const [fileError, setFileError] = useState<"type" | "size" | null>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const options = filterLibraryIconOptions(query);

	const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		const error = libraryIconFileError(file);
		setFileError(error);
		if (!error) onPickFile(file);
	};

	return (
		<div className="flex flex-col gap-3">
			<Input
				type="search"
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				placeholder={m.admin_libraries_icon_search_placeholder()}
				aria-label={m.admin_libraries_icon_search_label()}
				density="compact"
			/>

			{options.length > 0 ? (
				<fieldset className="m-0 grid max-h-64 min-w-0 grid-cols-6 gap-1 overflow-y-auto p-0 pr-1">
					<legend className="sr-only">{m.admin_libraries_icon_grid_label()}</legend>
					{options.map(({ name, Icon }) => {
						const value = lucideIconValue(name);
						const isSelected = selected === value;

						return (
							<Button
								key={name}
								type="button"
								variant="ghost"
								size="icon"
								title={name}
								aria-label={name}
								aria-pressed={isSelected}
								selected={isSelected}
								onClick={() => onSelect(value)}
							>
								<Icon aria-hidden="true" className="size-4" />
							</Button>
						);
					})}
				</fieldset>
			) : (
				<p className="text-muted-foreground py-6 text-center text-sm">{m.admin_libraries_icon_empty()}</p>
			)}

			{fileError && (
				<FieldError>{fileError === "type" ? m.admin_libraries_icon_error_type() : m.admin_libraries_icon_error_size()}</FieldError>
			)}

			<div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-3">
				<div className="flex min-w-0 flex-col gap-1">
					<input
						ref={fileInputRef}
						type="file"
						accept={LIBRARY_ICON_ACCEPT}
						aria-label={m.admin_libraries_icon_upload()}
						className="sr-only"
						onChange={handleFileChange}
					/>
					<AsyncButton
						type="button"
						variant="outline"
						size="sm"
						isPending={isUploading}
						pendingLabel={m.admin_libraries_icon_uploading()}
						onClick={() => fileInputRef.current?.click()}
						className="gap-2"
					>
						<Upload className="size-3.5" aria-hidden="true" />
						{m.admin_libraries_icon_upload()}
					</AsyncButton>
					<span className="text-muted-foreground text-xs">{m.admin_libraries_icon_upload_hint()}</span>
				</div>

				<Button type="button" variant="ghost" size="sm" disabled={!canReset || isUploading} onClick={onReset}>
					{m.admin_libraries_icon_default()}
				</Button>
			</div>
		</div>
	);
}

interface LibraryIconPickerProps {
	libraryId?: string;
	type: LibraryType;
	icon: string | null;
	previewUrl?: string;
	isUploading: boolean;
	disabled: boolean;
	onSelect: (value: string) => void;
	onPickFile: (file: File) => void;
	onReset: () => void;
	canReset: boolean;
}

/** The button that shows the current icon and opens the panel. Controlled: the owner decides what a choice does. */
function LibraryIconPicker({
	libraryId,
	type,
	icon,
	previewUrl,
	isUploading,
	disabled,
	onSelect,
	onPickFile,
	onReset,
	canReset,
}: LibraryIconPickerProps) {
	const [open, setOpen] = useState(false);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Button type="button" variant="outline" disabled={disabled} className="h-auto justify-start gap-3 py-2 pr-3 pl-2.5 sm:h-auto" />
				}
			>
				<span className="bg-muted/40 border-border text-primary flex size-10 shrink-0 items-center justify-center rounded-lg border">
					<LibraryIconView libraryId={libraryId} type={type} icon={icon} previewUrl={previewUrl} className="size-5 rounded-sm" />
				</span>
				<span className="text-sm font-medium">{m.admin_libraries_icon_change()}</span>
			</PopoverTrigger>
			<PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))]">
				<LibraryIconPanel
					selected={icon}
					onSelect={(value) => {
						onSelect(value);
						setOpen(false);
					}}
					onPickFile={onPickFile}
					onReset={onReset}
					canReset={canReset}
					isUploading={isUploading}
				/>
			</PopoverContent>
		</Popover>
	);
}

interface EditLibraryIconFieldProps {
	libraryId: string;
	type: LibraryType;
	icon: string | null;
	/** Receives the draft value; it is saved with the form. */
	onIconChange: (icon: string | null) => void;
}

/** Edit mode: the library exists, so a picked image uploads at once and the draft takes the stored value. */
export function EditLibraryIconField({ libraryId, type, icon, onIconChange }: EditLibraryIconFieldProps) {
	const { uploadLibraryIcon, removeLibraryIcon, isUploadingLibraryIcon, isRemovingLibraryIcon } = useAdminLibraries();

	const handlePickFile = async (file: File) => {
		try {
			const saved = await uploadLibraryIcon({ libraryId, file });
			onIconChange(saved.icon);
		} catch {
			// The mutation reports the failure; the draft keeps its previous icon.
		}
	};

	const handleReset = async () => {
		if (isUploadedIcon(icon)) {
			try {
				await removeLibraryIcon(libraryId);
			} catch {
				// The mutation reports the failure; the uploaded icon stays selected.
				return;
			}
		}
		onIconChange(null);
	};

	return (
		<LibraryIconPicker
			libraryId={libraryId}
			type={type}
			icon={icon}
			isUploading={isUploadingLibraryIcon || isRemovingLibraryIcon}
			disabled={isUploadingLibraryIcon || isRemovingLibraryIcon}
			onSelect={onIconChange}
			onPickFile={(file) => detach(handlePickFile(file))}
			onReset={() => detach(handleReset())}
			canReset={icon !== null}
		/>
	);
}

interface StagedLibraryIconFieldProps {
	type: LibraryType;
	icon: string | null;
	staged: StagedLibraryIcon | null;
	disabled: boolean;
	onIconChange: (icon: string | null) => void;
	onStagedChange: (next: StagedLibraryIcon | null) => void;
}

/** Create mode: the library has no id yet, so a picked image is kept in the form and uploaded after the library is saved. */
export function StagedLibraryIconField({ type, icon, staged, disabled, onIconChange, onStagedChange }: StagedLibraryIconFieldProps) {
	const handlePickFile = async (file: File) => {
		const previewUrl = await readAsDataUrl(file);
		onStagedChange({ file, previewUrl });
	};

	return (
		<LibraryIconPicker
			type={type}
			icon={icon}
			previewUrl={staged?.previewUrl}
			isUploading={false}
			disabled={disabled}
			onSelect={(value) => {
				onStagedChange(null);
				onIconChange(value);
			}}
			onPickFile={(file) => detach(handlePickFile(file))}
			onReset={() => {
				onStagedChange(null);
				onIconChange(null);
			}}
			canReset={staged !== null || icon !== null}
		/>
	);
}
