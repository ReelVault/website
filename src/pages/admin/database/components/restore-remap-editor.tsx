import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminFormSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

import { newRemapRow, type RemapIssue, type RemapRow } from "./restore-preview-utils";

const ISSUE_LABEL = {
	empty: () => m.admin_database_restore_remap_issue_empty(),
	traversal: () => m.admin_database_restore_remap_issue_traversal(),
	not_absolute: () => m.admin_database_restore_remap_issue_not_absolute(),
	identity: () => m.admin_database_restore_remap_issue_identity(),
	duplicate_from: () => m.admin_database_restore_remap_issue_duplicate_from(),
	duplicate_to: () => m.admin_database_restore_remap_issue_duplicate_to(),
	overlap: () => m.admin_database_restore_remap_issue_overlap(),
} as const satisfies Record<RemapIssue, () => string>;

/** Shared old-root → new-root mapping editor used by admin and setup restore previews. */
export function RestoreRemapEditor({
	rows,
	issues,
	onChangeRows,
	disabled = false,
	footer,
}: {
	rows: readonly RemapRow[];
	issues: Record<string, RemapIssue | undefined>;
	onChangeRows: (next: (current: RemapRow[]) => RemapRow[]) => void;
	disabled?: boolean | undefined;
	footer?: ReactNode;
}) {
	const updateRow = (id: string, field: "from" | "to", value: string) => {
		onChangeRows((current) => current.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
	};

	return (
		<AdminFormSection
			title={m.admin_database_restore_remap_title()}
			description={m.admin_database_restore_remap_description()}
			actions={
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={disabled}
					onClick={() => onChangeRows((current) => [...current, newRemapRow()])}
				>
					<Plus className="size-3.5" aria-hidden="true" />
					{m.admin_database_restore_remap_add()}
				</Button>
			}
		>
			{rows.length === 0 ? (
				<p className="text-muted-foreground text-xs">{m.admin_database_restore_remap_empty()}</p>
			) : (
				<div className="flex flex-col gap-3">
					{rows.map((row, index) => {
						const issue = issues[row.id];

						return (
							<div key={row.id} className="border-border/60 flex flex-col gap-2 rounded-lg border p-3">
								<div className="flex items-center justify-between gap-2">
									<Label>{m.admin_database_restore_remap_row({ index: index + 1 })}</Label>
									<Button
										type="button"
										variant="destructive-ghost"
										size="icon-xs"
										disabled={disabled}
										onClick={() => onChangeRows((current) => current.filter((item) => item.id !== row.id))}
										aria-label={m.admin_database_restore_remap_remove({ index: index + 1 })}
									>
										<Trash2 className="size-3.5" aria-hidden="true" />
									</Button>
								</div>
								<div className="grid gap-2 sm:grid-cols-2">
									<div className="flex flex-col gap-1">
										<Label htmlFor={`remap-from-${row.id}`}>{m.admin_database_restore_remap_from()}</Label>
										<Input
											id={`remap-from-${row.id}`}
											value={row.from}
											onChange={(event) => updateRow(row.id, "from", event.target.value)}
											placeholder="/old/library"
											aria-invalid={issue !== undefined}
										/>
									</div>
									<div className="flex flex-col gap-1">
										<Label htmlFor={`remap-to-${row.id}`}>{m.admin_database_restore_remap_to()}</Label>
										<Input
											id={`remap-to-${row.id}`}
											value={row.to}
											onChange={(event) => updateRow(row.id, "to", event.target.value)}
											placeholder="/new/library"
											aria-invalid={issue !== undefined}
										/>
									</div>
								</div>
								{issue !== undefined && (
									<p role="alert" className="text-destructive text-xs">
										{ISSUE_LABEL[issue]()}
									</p>
								)}
							</div>
						);
					})}
				</div>
			)}
			{footer}
		</AdminFormSection>
	);
}
