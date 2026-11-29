import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useDetailsViewPreferences } from "@/client/hooks/use-details-view-preferences";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";
import {
	DEFAULT_DETAILS_VIEW_PREFERENCES,
	DETAILS_SECTION_IDS,
	type DetailsMetaChipId,
	type DetailsSectionId,
	moveDetailsMetaChip,
	resetDetailsViewPreferences,
	setDetailsViewPreferences,
	toggleDetailsSection,
} from "@/utils/details-view-preferences";

const SECTION_LABELS: Record<DetailsSectionId, () => string> = {
	cast: m.web_cast_crew,
	seasons: m.player_seasons_and_episodes,
	history: m.user_history_heading,
	similar: m.web_similar_section,
	technicalInfo: m.web_available_video_versions,
};

const CHIP_LABELS: Record<DetailsMetaChipId, () => string> = {
	year: m.common_release_year,
	genres: m.common_genre_word,
	versions: m.player_version_word,
};

/** Profile-scoped layout choices for title pages. Stored locally until the server exposes fields. */
export function DetailsViewPreferences() {
	const { profile } = useCurrentUser();
	const preferences = useDetailsViewPreferences();

	if (!profile) return null;

	const commit = (next: typeof preferences) => setDetailsViewPreferences(profile.id, next);

	return (
		<div className="flex flex-col gap-5">
			<Field className="gap-2">
				<FieldLabel>{m.settings_details_sections_title()}</FieldLabel>
				<FieldDescription>{m.settings_details_sections_hint()}</FieldDescription>
				<div className="flex flex-col gap-2">
					{DETAILS_SECTION_IDS.map((id) => {
						const label = SECTION_LABELS[id]();
						const checked = !preferences.hiddenSections.includes(id);

						return (
							<div key={id} className="border-border bg-background/40 flex min-h-11 items-center gap-3 rounded-xl border px-3 text-sm">
								<Switch checked={checked} onCheckedChange={() => commit(toggleDetailsSection(preferences, id))} aria-label={label} />
								<span>{label}</span>
							</div>
						);
					})}
				</div>
			</Field>

			<Field className="gap-2">
				<FieldLabel>{m.settings_details_meta_order()}</FieldLabel>
				<FieldDescription>{m.settings_details_meta_order_hint()}</FieldDescription>
				<ol className="flex flex-wrap gap-2">
					{preferences.metaOrder.map((id, index) => {
						const label = CHIP_LABELS[id]();

						return (
							<li key={id}>
								<Badge variant="secondary">
									<span className="text-muted-foreground font-mono text-xs">{index + 1}</span>
									{label}
									<button
										type="button"
										disabled={index === 0}
										className="text-muted-foreground hover:text-foreground -my-3.5 p-3.5 disabled:opacity-40 sm:my-0 sm:p-0"
										aria-label={m.settings_details_move_earlier({ item: label })}
										onClick={() => commit(moveDetailsMetaChip(preferences, id, -1))}
									>
										<ArrowLeft className="size-3" aria-hidden="true" />
									</button>
									<button
										type="button"
										disabled={index === preferences.metaOrder.length - 1}
										className="text-muted-foreground hover:text-foreground -my-3.5 p-3.5 disabled:opacity-40 sm:my-0 sm:p-0"
										aria-label={m.settings_details_move_later({ item: label })}
										onClick={() => commit(moveDetailsMetaChip(preferences, id, 1))}
									>
										<ArrowRight className="size-3" aria-hidden="true" />
									</button>
								</Badge>
							</li>
						);
					})}
				</ol>
			</Field>

			<div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={
						preferences.hiddenSections.length === DEFAULT_DETAILS_VIEW_PREFERENCES.hiddenSections.length &&
						preferences.metaOrder.every((id, index) => id === DEFAULT_DETAILS_VIEW_PREFERENCES.metaOrder[index])
					}
					onClick={() => resetDetailsViewPreferences(profile.id)}
				>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					{m.settings_details_reset()}
				</Button>
			</div>
		</div>
	);
}
