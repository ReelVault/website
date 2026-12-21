import type { CurationItemResult } from "@reelvault/sdk/client";
import { Check, X } from "lucide-react";

import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

/** Each server result is shown on its own; a batch failure never hides the paths that succeeded. */
export function CurationResultList({ results }: { results: readonly CurationItemResult[] }) {
	return (
		<ul
			aria-label={m.admin_curation_results_title()}
			className="border-border/70 flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg border p-2"
		>
			{results.map((result) => {
				const succeeded = result.status === "ok" || result.status === "wouldApply";

				return (
					<li key={result.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
						<span
							className={
								succeeded ? "text-success flex items-center gap-1 font-medium" : "text-destructive flex items-center gap-1 font-medium"
							}
						>
							{succeeded ? <Check className="size-3.5" aria-hidden="true" /> : <X className="size-3.5" aria-hidden="true" />}
							{succeeded ? m.admin_curation_result_ok() : m.admin_curation_result_failed()}
						</span>
						<code className="text-foreground font-mono break-all">{result.id}</code>
						{succeeded && result.mediaFileId && <span className="text-muted-foreground">{m.admin_curation_result_media_file()}</span>}
						{!succeeded && result.code && (
							<span className="text-muted-foreground">{translateCode(result.code, m.components_unknown_error())}</span>
						)}
					</li>
				);
			})}
		</ul>
	);
}
