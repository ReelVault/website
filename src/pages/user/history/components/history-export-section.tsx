import { Download } from "lucide-react";

import { useExportHistory } from "@/client/hooks/use-history-export";
import { AsyncButton } from "@/components/async-button";
import { m } from "@/paraglide/messages";

import { UserSurface } from "../../components/user-ui";

/** Exports the active profile's whole history; the server applies any filters. */
export function HistoryExportSection() {
	const { exportHistory, isExporting } = useExportHistory();

	return (
		<UserSurface className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<h2 className="font-heading text-foreground text-sm font-bold">{m.user_history_export()}</h2>
				<p className="text-muted-foreground text-xs">{m.user_history_export_description()}</p>
			</div>
			<div className="flex flex-wrap gap-2">
				<AsyncButton
					type="button"
					variant="outline"
					className="min-h-11"
					isPending={isExporting}
					pendingLabel={m.user_history_exporting()}
					aria-busy={isExporting}
					aria-label={m.user_history_export_csv()}
					onClick={() => exportHistory({ format: "csv" })}
				>
					<Download className="size-4" aria-hidden="true" /> {m.user_history_export_csv()}
				</AsyncButton>
				<AsyncButton
					type="button"
					variant="outline"
					className="min-h-11"
					isPending={isExporting}
					pendingLabel={m.user_history_exporting()}
					aria-busy={isExporting}
					aria-label={m.user_history_export_json()}
					onClick={() => exportHistory({ format: "json" })}
				>
					<Download className="size-4" aria-hidden="true" /> {m.user_history_export_json()}
				</AsyncButton>
			</div>
		</UserSurface>
	);
}
