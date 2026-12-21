import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";

import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useDashboardRowPreferences } from "@/client/hooks/use-dashboard-row-preferences";
import { PreferenceRow } from "@/components/preference-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";
import {
	DASHBOARD_ROW_IDS,
	type DashboardRowId,
	isDefaultDashboardRowPreferences,
	moveDashboardRow,
	resetDashboardRowPreferences,
	setDashboardRowPreferences,
	toggleDashboardRow,
} from "@/utils/dashboard-row-preferences";

const ROW_LABELS: Record<DashboardRowId, () => string> = {
	continueWatching: () => m.web_row_continue_watching(),
	recommendations: () => m.web_for_you_title(),
	popular: () => m.web_popular_title(),
	lastAdded: () => m.admin_dashboard_last_added_title(),
};

/** Visibility and order of the home shelves; each row still reads its own server query. */
export function DashboardRowPreferences() {
	const { profile } = useCurrentUser();
	const preferences = useDashboardRowPreferences();

	if (!profile) return null;

	const hidden = new Set(preferences.hidden);
	const commit = (next: typeof preferences) => setDashboardRowPreferences(profile.id, next);

	return (
		<div className="flex flex-col gap-5">
			<Field className="gap-2">
				<FieldLabel>{m.settings_dashboard_rows_title()}</FieldLabel>
				<FieldDescription>{m.settings_dashboard_rows_hint()}</FieldDescription>
				<ol className="flex flex-col gap-2">
					{preferences.order.map((id, index) => {
						const label = ROW_LABELS[id]();
						const visible = !hidden.has(id);

						return (
							<PreferenceRow as="li" key={id}>
								<Switch checked={visible} onCheckedChange={() => commit(toggleDashboardRow(preferences, id))} aria-label={label} />
								<Badge variant="secondary">{index + 1}</Badge>
								<span className="min-w-0 flex-1 truncate">{label}</span>
								<button
									type="button"
									disabled={index === 0}
									className="text-muted-foreground hover:text-foreground -my-3.5 p-3.5 disabled:opacity-40 sm:my-0 sm:p-0"
									aria-label={m.settings_details_move_earlier({ item: label })}
									onClick={() => commit(moveDashboardRow(preferences, id, -1))}
								>
									<ArrowLeft className="size-3" aria-hidden="true" />
								</button>
								<button
									type="button"
									disabled={index === DASHBOARD_ROW_IDS.length - 1}
									className="text-muted-foreground hover:text-foreground -my-3.5 p-3.5 disabled:opacity-40 sm:my-0 sm:p-0"
									aria-label={m.settings_details_move_later({ item: label })}
									onClick={() => commit(moveDashboardRow(preferences, id, 1))}
								>
									<ArrowRight className="size-3" aria-hidden="true" />
								</button>
							</PreferenceRow>
						);
					})}
				</ol>
			</Field>
			<div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={isDefaultDashboardRowPreferences(preferences)}
					onClick={() => resetDashboardRowPreferences(profile.id)}
				>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					{m.settings_dashboard_rows_reset()}
				</Button>
			</div>
		</div>
	);
}
