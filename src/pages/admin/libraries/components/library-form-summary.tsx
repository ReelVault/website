import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { cn } from "cn";
import { Check, CircleAlert } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { m } from "@/paraglide/messages";

import { libraryTypeLabel } from "./library-card-utils";
import type { PathField } from "./library-constants";
import { LibraryHealthNotice } from "./library-health-indicator";

/** Read-only summary that stays beside a long form and lists what still blocks saving. */
export function LibraryFormSummary({
	name,
	type,
	paths,
	invalidPathCount = 0,
	className,
}: {
	name: string;
	type: LibraryWithRelations["type"];
	paths: readonly PathField[];
	invalidPathCount?: number;
	className?: string;
}) {
	const hasName = name.trim().length > 0;
	const validPaths = paths.filter((path) => path.value.trim().length > 0).length;
	const checks = [
		{ label: m.admin_libraries_form_name_required(), ok: hasName },
		{ label: m.admin_libraries_form_path_required(), ok: validPaths > 0 },
	];

	return (
		<Card variant="subtle" className={className}>
			<CardHeader size="section" className="border-b">
				<CardTitle>{m.admin_libraries_form_summary_title()}</CardTitle>
			</CardHeader>
			<CardContent size="comfortable" className="flex flex-col gap-4">
				<LibraryHealthNotice count={invalidPathCount} />
				<dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
					<dt className="text-muted-foreground">{m.admin_libraries_content_type()}</dt>
					<dd className="text-foreground truncate font-medium">{libraryTypeLabel(type)}</dd>
					<dt className="text-muted-foreground">{m.admin_libraries_name_label()}</dt>
					<dd className="text-foreground truncate font-medium">{hasName ? name.trim() : m.common_none()}</dd>
					<dt className="text-muted-foreground">{m.admin_libraries_source_directories()}</dt>
					<dd className="text-foreground font-medium tabular-nums">{validPaths}</dd>
				</dl>
				<ul className="border-border/70 flex flex-col gap-2 border-t pt-3">
					{checks.map((check) => (
						<li key={check.label} className={cn("flex items-start gap-2 text-xs", check.ok ? "text-muted-foreground" : "text-destructive")}>
							{check.ok ? (
								<Check className="mt-px size-3.5 shrink-0" aria-hidden="true" />
							) : (
								<CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
							)}
							<span>{check.label}</span>
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}
