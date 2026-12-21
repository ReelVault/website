import type { PluginOperationCircuitState, PluginOperationStatsEntry } from "@reelvault/sdk/client";
import { Activity, RotateCcw } from "lucide-react";

import { useAdminPluginOperations } from "@/client/hooks/use-admin-plugin-operations";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { detach } from "@/lib/detach";
import { ActionReason } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { formatDateTime } from "@/utils/format-utils";

const PHASE_LABELS: Record<PluginOperationStatsEntry["phase"], () => string> = {
	before: () => m.admin_plugins_operations_phase_before(),
	around: () => m.admin_plugins_operations_phase_around(),
	after: () => m.admin_plugins_operations_phase_after(),
};

const STATE_LABELS: Record<PluginOperationCircuitState, () => string> = {
	closed: () => m.admin_plugins_operations_state_closed(),
	open: () => m.admin_plugins_operations_state_open(),
	"half-open": () => m.admin_plugins_operations_state_half_open(),
};

const STATE_VARIANTS: Record<PluginOperationCircuitState, "success" | "destructive" | "warning"> = {
	closed: "success",
	open: "destructive",
	"half-open": "warning",
};

/** In-memory circuit counters of one installed plugin, with the server-owned reset decision. */
export function PluginOperationsPanel({ pluginId }: { pluginId: string }) {
	const { statsQuery, view, reset, isResetting } = useAdminPluginOperations(pluginId);
	const stats = view?.stats ?? [];
	const decision = view?.actions.reset;
	const canReset = actionAllowed(decision) && stats.length > 0 && !isResetting;

	return (
		<Card>
			<CardHeader>
				<CardTitle>{m.admin_plugins_operations_title()}</CardTitle>
				<CardDescription>{m.admin_plugins_operations_description()}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				<p className="text-muted-foreground text-xs">{m.admin_plugins_operations_memory_hint()}</p>

				{statsQuery.isLoading && <AppLoadingState label={m.admin_plugins_operations_loading()} className="min-h-24" />}

				{statsQuery.isError && statsQuery.data === undefined && (
					<AppErrorState
						title={m.admin_plugins_operations_failed_to_load()}
						error={statsQuery.error}
						onRetry={() => detach(statsQuery.refetch)}
					/>
				)}

				{view && (
					<>
						{stats.length === 0 ? (
							<AppEmptyState
								title={m.admin_plugins_operations_empty_title()}
								description={m.admin_plugins_operations_empty_description()}
								icon={Activity}
								className="min-h-32"
							/>
						) : (
							<Table caption={m.admin_plugins_operations_title()}>
								<TableHeader>
									<TableRow>
										<TableHead>{m.admin_plugins_operations_column_operation()}</TableHead>
										<TableHead>{m.admin_plugins_operations_column_phase()}</TableHead>
										<TableHead>{m.admin_plugins_operations_column_failures()}</TableHead>
										<TableHead>{m.admin_plugins_operations_column_circuit()}</TableHead>
										<TableHead>{m.admin_plugins_operations_column_skipped()}</TableHead>
										<TableHead>{m.admin_plugins_operations_column_last_failure()}</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{stats.map((entry) => (
										<TableRow key={`${entry.pluginId}:${entry.operation}:${entry.phase}`}>
											<TableCell tone="mono">{entry.operation}</TableCell>
											<TableCell>{PHASE_LABELS[entry.phase]()}</TableCell>
											<TableCell>{entry.failures}</TableCell>
											<TableCell>
												<Badge variant={STATE_VARIANTS[entry.circuitState]}>{STATE_LABELS[entry.circuitState]()}</Badge>
											</TableCell>
											<TableCell>{entry.skipped}</TableCell>
											<TableCell tone="muted">
												{entry.lastFailureAtMs === null ? m.admin_plugins_operations_never() : formatDateTime(entry.lastFailureAtMs)}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						)}

						<div className="border-border/60 flex flex-col gap-2 border-t pt-4">
							<div className="flex flex-wrap items-center gap-2">
								{canReset ? (
									<ConfirmAction
										trigger={
											<Button type="button" size="sm" disabled={isResetting}>
												<RotateCcw aria-hidden="true" className="size-3.5" />
												{m.admin_plugins_operations_reset()}
											</Button>
										}
										title={m.admin_plugins_operations_reset_confirm_title()}
										description={m.admin_plugins_operations_reset_confirm_description()}
										confirmLabel={m.admin_plugins_operations_reset()}
										onConfirm={() => reset({})}
									/>
								) : (
									<Button
										type="button"
										size="sm"
										disabled
										title={actionReason(decision) ?? (stats.length === 0 ? m.admin_plugins_operations_reset_empty() : undefined)}
									>
										<RotateCcw aria-hidden="true" className="size-3.5" />
										{m.admin_plugins_operations_reset()}
									</Button>
								)}
							</div>
							<ActionReason decision={decision} />
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
