import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { m } from "@/paraglide/messages";
import type { RatingScale } from "@/utils/rating-scale";
import { LIBRARY_LETTERS, ratingFilterLabel, watchedLabel } from "./library-filter-controls.utils";
import {
	isOneOf,
	LIBRARY_RATING_VALUES,
	LIBRARY_WATCHED_VALUES,
	type LibraryRatingFilter,
	type LibraryWatchedFilter,
} from "./use-library-logic";

function OptionCount({ count }: { count: number | undefined }) {
	if (count === undefined) return null;

	return <span className="text-muted-foreground text-xs tabular-nums">{count}</span>;
}

// The slider emits either a single number or a value array; only a two-element
// array is a meaningful range commit. Returns null when the payload is unusable.
function readRange(value: number | readonly number[], fallback: [number, number], precision?: number): [number, number] | null {
	if (typeof value === "number" || value.length !== 2) return null;

	const round = (part: number): number => (precision === undefined ? part : Number(part.toFixed(precision)));
	const low = round(value[0] ?? fallback[0]);
	const high = round(value[1] ?? fallback[1]);

	return [Math.min(low, high), Math.max(low, high)];
}

export function GenreFilterControl({
	genres,
	selected,
	onChange,
	counts,
}: {
	genres: Array<{ id: string; name: string }>;
	selected: string[];
	onChange: (value: string[]) => void;
	counts?: Readonly<Record<string, number>>;
}) {
	if (genres.length === 0) return <p className="text-muted-foreground text-sm">{m.web_filter_no_genres()}</p>;

	return (
		<ToggleGroup
			multiple
			variant="chip"
			size="sm"
			value={selected}
			onValueChange={onChange}
			aria-label={m.web_filter_genre()}
			className="w-full flex-wrap"
		>
			{genres.map((genre) => (
				<ToggleGroupItem key={genre.id} value={genre.id}>
					{genre.name}
					<OptionCount count={counts?.[genre.id]} />
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

/**
 * Range slider with local drag state; the committed value goes up only on release,
 * so a drag fires one query instead of one per pixel.
 */
export function RangeFilterControl({
	id,
	value,
	onChange,
	bounds,
	step,
	label,
	count,
	precision,
}: {
	id: string;
	value: [number, number];
	onChange: (value: [number, number]) => void;
	bounds: { min: number; max: number };
	step: number;
	label: (range: [number, number]) => string;
	count?: number;
	/** Decimal places to commit, e.g. 1 for the 0–10 rating range. */
	precision?: number;
}) {
	const [local, setLocal] = useState<[number, number]>(value);
	// Adopt external resets while rendering (React's "adjust state when props change" pattern).
	const [lastSynced, setLastSynced] = useState(value);
	if (value !== lastSynced) {
		setLastSynced(value);
		setLocal(value);
	}

	return (
		<div className="flex flex-col gap-3">
			<p id={`${id}-label`} className="text-sm font-medium tabular-nums">
				{label(local)}
			</p>
			{count !== undefined && <p className="text-muted-foreground text-xs tabular-nums">{m.common_items_count({ count })}</p>}
			<Slider
				aria-labelledby={`${id}-label`}
				value={local}
				min={bounds.min}
				max={bounds.max}
				step={step}
				onValueChange={(next) => {
					const range = readRange(next, [bounds.min, bounds.max], precision);
					if (range) setLocal(range);
				}}
				onValueCommitted={(next) => {
					const range = readRange(next, [bounds.min, bounds.max], precision);
					if (range) onChange(range);
				}}
			/>
		</div>
	);
}

export function WatchedFilterControl({
	value,
	onChange,
	counts,
}: {
	value: LibraryWatchedFilter;
	onChange: (value: LibraryWatchedFilter) => void;
	counts?: Readonly<Record<string, number>>;
}) {
	return (
		<ToggleGroup
			variant="chip"
			size="sm"
			value={[value]}
			onValueChange={(next) => {
				const picked = next[0];
				onChange(isOneOf(LIBRARY_WATCHED_VALUES, picked) ? picked : "all");
			}}
			aria-label={m.web_watch_status_label()}
			className="w-full flex-wrap"
		>
			{LIBRARY_WATCHED_VALUES.map((option) => (
				<ToggleGroupItem key={option} value={option}>
					{watchedLabel(option)}
					<OptionCount count={counts?.[option]} />
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

export function RatingFilterControl({
	value,
	onChange,
	counts,
	scale = "like",
}: {
	value: LibraryRatingFilter;
	onChange: (value: LibraryRatingFilter) => void;
	counts?: Readonly<Record<string, number>>;
	scale?: RatingScale;
}) {
	return (
		<ToggleGroup
			variant="chip"
			size="sm"
			value={[value]}
			onValueChange={(next) => {
				const picked = next[0];
				onChange(isOneOf(LIBRARY_RATING_VALUES, picked) ? picked : "all");
			}}
			aria-label={m.web_my_rating()}
			className="w-full flex-wrap"
		>
			{LIBRARY_RATING_VALUES.map((option) => (
				<ToggleGroupItem key={option} value={option}>
					{ratingFilterLabel(option, scale)}
					<OptionCount count={counts?.[option]} />
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

export interface FacetOption {
	value: string;
	label: string;
	count: number;
}

/**
 * One server-counted bucket list. Options come from `getFacets` (never from a
 * downloaded catalog), and pressing the active bucket clears the filter so the
 * facet's other counts stay visible.
 */
export function FacetOptionControl({
	options,
	selected,
	onChange,
	ariaLabel,
	labelFor,
}: {
	options: FacetOption[];
	selected: string;
	onChange: (value: string) => void;
	ariaLabel: string;
	labelFor?: (option: FacetOption) => string;
}) {
	if (options.length === 0) return <p className="text-muted-foreground text-sm">{m.web_filter_no_options()}</p>;

	return (
		<ToggleGroup
			variant="chip"
			size="sm"
			value={selected ? [selected] : []}
			onValueChange={(next) => onChange(next[0] === selected ? "" : (next[0] ?? ""))}
			aria-label={ariaLabel}
			className="w-full flex-wrap"
		>
			{options.map((option) => (
				<ToggleGroupItem key={option.value} value={option.value}>
					{labelFor ? labelFor(option) : option.label}
					<OptionCount count={option.count} />
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}

/**
 * Server-side first-letter filter. `#` matches titles whose first character is not
 * an ASCII letter (digits, symbols, accents). Pressing the active letter clears it.
 */
export function LetterFilterControl({ value, onChange }: { value: string; onChange: (value: string) => void }) {
	return (
		<ToggleGroup
			variant="chip"
			size="sm"
			spacing={1}
			value={value ? [value] : []}
			onValueChange={(next) => onChange(next[0] ?? "")}
			aria-label={m.web_library_alphabet_aria()}
			className="grid w-full grid-cols-7"
		>
			{LIBRARY_LETTERS.map((letter) => (
				<ToggleGroupItem key={letter} value={letter} aria-label={m.web_library_alphabet_jump({ letter })}>
					{letter}
				</ToggleGroupItem>
			))}
		</ToggleGroup>
	);
}
