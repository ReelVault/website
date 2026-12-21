import type { LibraryPathHealth } from "@reelvault/sdk";
import { ArrowDownAZ, Plus } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";

import type { PathField } from "./library-constants";
import { createPathField, sortPathFields } from "./library-constants";
import { LibraryPathInputRow } from "./library-path-input-row";

const PathPickerDialog = lazy(async () => {
	const mod = await import("@/components/path-picker-dialog");

	return { default: mod.PathPickerDialog };
});

interface LibraryPathsSectionProps {
	paths: PathField[];
	onChange: (updater: (current: PathField[]) => PathField[]) => void;
	idPrefix: string;
	showValidation?: boolean;
	onTouch?: () => void;
	pathHealthById?: ReadonlyMap<string, LibraryPathHealth>;
}

export function LibraryPathsSection({
	paths,
	onChange,
	idPrefix,
	showValidation = false,
	onTouch,
	pathHealthById,
}: LibraryPathsSectionProps) {
	const [pickerState, setPickerState] = useState<{ open: boolean; index: number | null; initialPath: string }>({
		open: false,
		index: null,
		initialPath: "/",
	});
	const emptyCount = paths.filter((path) => path.value.trim() === "").length;

	const touch = () => onTouch?.();
	const addPathField = () => {
		touch();
		onChange((current) => [...current, createPathField()]);
	};
	const sortPaths = () => onChange((current) => sortPathFields(current));

	const removePathField = (index: number) => {
		touch();
		onChange((current) => {
			const next = current.filter((_, currentIndex) => currentIndex !== index);

			return next.length > 0 ? next : [createPathField()];
		});
	};

	const updatePathField = (index: number, update: Partial<Omit<PathField, "id">>) => {
		touch();
		onChange((current) => current.map((path, currentIndex) => (currentIndex === index ? { ...path, ...update } : path)));
	};

	const openPickerForIndex = (index: number) => {
		const currentVal = paths[index]?.value.trim();
		setPickerState({
			open: true,
			index,
			initialPath: currentVal !== undefined && currentVal.length > 0 ? currentVal : "/",
		});
	};

	const handlePathPicked = (selectedPath: string) => {
		if (pickerState.index !== null) {
			updatePathField(pickerState.index, { value: selectedPath });
		}
	};

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div>
					<Label>{m.admin_libraries_source_directories_with_media()}</Label>
					<p className="text-muted-foreground text-xs">{m.admin_libraries_point_to_folders()}</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						variant="ghost"
						tone="muted"
						size="sm"
						disabled={paths.length < 2}
						onClick={sortPaths}
						aria-label={m.admin_libraries_form_sort_paths()}
					>
						<ArrowDownAZ className="size-3.5" />
						<span>{m.admin_libraries_form_sort_paths()}</span>
					</Button>
					<Button type="button" variant="outline" size="sm" onClick={addPathField}>
						<Plus className="text-primary size-3.5" />
						<span>{m.admin_libraries_add_directory()}</span>
					</Button>
				</div>
			</div>

			<div className="flex flex-col gap-2">
				{paths.map((path, index) => (
					<LibraryPathInputRow
						key={path.id}
						path={path}
						index={index}
						idPrefix={idPrefix}
						canRemove={paths.length > 1}
						showValidation={showValidation}
						health={pathHealthById?.get(path.id)}
						onUpdate={updatePathField}
						onRemove={removePathField}
						onOpenPicker={openPickerForIndex}
					/>
				))}
			</div>

			{showValidation && emptyCount > 0 && <FieldError>{m.admin_libraries_form_path_empty()}</FieldError>}

			{pickerState.open && (
				<Suspense fallback={null}>
					<PathPickerDialog
						open={pickerState.open}
						onOpenChange={(open) => setPickerState((prev) => ({ ...prev, open }))}
						initialPath={pickerState.initialPath}
						onSelectPath={handlePathPicked}
					/>
				</Suspense>
			)}
		</div>
	);
}
