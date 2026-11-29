import { RotateCcw } from "lucide-react";
import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { useLibraryGenres } from "@/client/hooks/use-library-metadata";
import { useLibraryViewPreferences } from "@/client/hooks/use-library-view-preferences";
import { PreferenceLanguageList, PreferenceSelect } from "@/components/preference-controls";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import {
	isDefaultLibraryViewPreferences,
	LIBRARY_CARD_SIZES,
	LIBRARY_DEFAULT_SORT_BY_VALUES,
	LIBRARY_DEFAULT_SORT_ORDER_VALUES,
	LIBRARY_DEFAULT_TYPE_VALUES,
	LIBRARY_VIEW_MODES,
	resetLibraryViewPreferences,
	type LibraryViewPreferences as StoredLibraryViewPreferences,
	setLibraryViewPreferences,
} from "@/utils/library-view-preferences";

const VIEW_LABELS = {
	grid: () => m.settings_library_view_grid(),
	list: () => m.settings_library_view_list(),
} as const;

const CARD_SIZE_LABELS = {
	compact: () => m.settings_library_card_compact(),
	normal: () => m.settings_library_card_normal(),
	large: () => m.settings_library_card_large(),
} as const;

const TYPE_LABELS = {
	all: () => m.common_all(),
	movie: () => m.navbar_movies(),
	tv_show: () => m.navbar_series(),
} as const;

const SORT_LABELS = {
	title: () => m.admin_analytics_title_column(),
	sortTitle: () => m.web_title_custom_order(),
	releaseDate: () => m.common_release_year(),
	popularity: () => m.admin_metadata_popularity(),
	recentlyAdded: () => m.admin_media_sort_recently_added(),
	updatedAt: () => m.admin_media_sort_recently_updated(),
} as const;

const OPTIONS = <T extends string>(values: readonly T[], labels: Record<T, () => string>): string[][] =>
	values.map((value) => [value, labels[value]()]);

/** Layout and filter defaults that the server has no profile fields for, stored per profile. */
export function LibraryViewPreferences() {
	const { profile } = useCurrentUser();
	const preferences = useLibraryViewPreferences();
	const genres = useLibraryGenres().data?.data ?? [];

	if (!profile) return null;

	const commit = (next: StoredLibraryViewPreferences) => setLibraryViewPreferences(profile.id, next);
	const commitFilters = (patch: Partial<StoredLibraryViewPreferences["defaultFilters"]>) =>
		commit({ ...preferences, defaultFilters: { ...preferences.defaultFilters, ...patch } });

	return (
		<div className="flex flex-col gap-5">
			<div className="grid gap-5 sm:grid-cols-2">
				<PreferenceSelect
					label={m.settings_library_view_title()}
					description={m.settings_library_view_hint()}
					value={preferences.view}
					onChange={(value) => {
						const picked = LIBRARY_VIEW_MODES.find((mode) => mode === value);
						if (picked) commit({ ...preferences, view: picked });
					}}
					options={OPTIONS(LIBRARY_VIEW_MODES, VIEW_LABELS)}
				/>
				<PreferenceSelect
					label={m.settings_library_card_size()}
					description={m.settings_library_card_size_hint()}
					value={preferences.cardSize}
					onChange={(value) => {
						const picked = LIBRARY_CARD_SIZES.find((size) => size === value);
						if (picked) commit({ ...preferences, cardSize: picked });
					}}
					options={OPTIONS(LIBRARY_CARD_SIZES, CARD_SIZE_LABELS)}
				/>
				<PreferenceSelect
					label={m.settings_library_default_type()}
					description={m.settings_library_default_type_hint()}
					value={preferences.defaultFilters.type}
					onChange={(value) => {
						const picked = LIBRARY_DEFAULT_TYPE_VALUES.find((type) => type === value);
						if (picked) commitFilters({ type: picked });
					}}
					options={OPTIONS(LIBRARY_DEFAULT_TYPE_VALUES, TYPE_LABELS)}
				/>
				<PreferenceSelect
					label={m.web_library_sorting_label()}
					description={m.settings_library_default_sort_hint()}
					value={preferences.defaultFilters.sortBy}
					onChange={(value) => {
						const picked = LIBRARY_DEFAULT_SORT_BY_VALUES.find((sortBy) => sortBy === value);
						if (picked) commitFilters({ sortBy: picked });
					}}
					options={OPTIONS(LIBRARY_DEFAULT_SORT_BY_VALUES, SORT_LABELS)}
				/>
				<PreferenceSelect
					label={m.web_sort_order_label()}
					value={preferences.defaultFilters.sortOrder}
					onChange={(value) => {
						const picked = LIBRARY_DEFAULT_SORT_ORDER_VALUES.find((order) => order === value);
						if (picked) commitFilters({ sortOrder: picked });
					}}
					options={OPTIONS(LIBRARY_DEFAULT_SORT_ORDER_VALUES, {
						asc: () => m.web_ascending(),
						desc: () => m.web_descending(),
					})}
				/>
			</div>
			<PreferenceLanguageList
				label={m.web_filter_genre()}
				description={m.settings_library_default_genre_hint()}
				value={preferences.defaultFilters.genreIds.join(",")}
				onChange={(value) => commitFilters({ genreIds: value.split(",").filter(Boolean) })}
				options={genres.map((genre) => [genre.id, genre.name])}
			/>
			<p className="text-muted-foreground text-xs">{m.settings_library_default_note()}</p>
			<div>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={isDefaultLibraryViewPreferences(preferences)}
					onClick={() => resetLibraryViewPreferences(profile.id)}
				>
					<RotateCcw className="size-3.5" aria-hidden="true" />
					{m.settings_library_view_reset()}
				</Button>
			</div>
		</div>
	);
}
