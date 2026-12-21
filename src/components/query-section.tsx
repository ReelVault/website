import type { ReactNode } from "react";

import { AppErrorState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

interface QuerySectionProps<T> {
	data: T | undefined;
	isPending: boolean;
	isError: boolean;
	/** The query failure, shown by the default error state. */
	error?: Error | null;
	/** Wired to the default error state's retry action. */
	onRetry?: () => void;
	errorTitle?: string;
	errorDescription?: ReactNode;
	/** Custom error slot (its retry wiring stays at the call site). Omit for the shared error state. */
	errorSlot?: ReactNode;
	/** Show the compact refresh-failed note above cached content (default: true). Set false when a sibling section already shows it for the same query. */
	refreshNote?: boolean;
	isEmpty?: (data: T) => boolean;
	/** Rendered for an empty result; defaults to nothing (the section stays absent). */
	empty?: ReactNode;
	/** Rendered while pending; defaults to a skeleton block. */
	loading?: ReactNode;
	children: (data: T) => ReactNode;
}

/**
 * The one pending / error / empty / success switch for a query-backed section.
 * Pending wins over error, which wins over empty; `children` only ever receives
 * settled data, so a section never guesses from `undefined`. The full error
 * state needs the query to have no data at all: a failed refetch with cached
 * data keeps the content (or the empty state) under a compact refresh-failed
 * note instead of swapping known content for the error. The note is a polite
 * status, not an alert: it stays on screen as inline information, and two
 * sections fed by one query must not raise the same failure twice. Callers
 * keep their own wrappers (headings, cards) by passing them through the slots.
 */
export function QuerySection<T>({
	data,
	isPending,
	isError,
	error,
	onRetry,
	errorTitle,
	errorDescription,
	errorSlot,
	refreshNote = true,
	isEmpty,
	empty,
	loading,
	children,
}: QuerySectionProps<T>) {
	if (isPending) {
		return (
			loading ?? (
				<div className="space-y-3" role="status" aria-label={m.components_states_loading()} aria-busy="true">
					<Skeleton className="h-24 w-full" />
					<Skeleton className="h-24 w-full" />
				</div>
			)
		);
	}

	if (isError && data === undefined) {
		return errorSlot ?? <AppErrorState title={errorTitle} description={errorDescription} error={error} onRetry={onRetry} />;
	}

	const content = data === undefined || isEmpty?.(data) ? (empty ?? null) : children(data);

	if (!(isError && refreshNote)) return content;

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-wrap items-center gap-3">
				<span className="text-destructive text-sm" role="status">
					{m.components_states_refresh_failed()}
				</span>
				{onRetry !== undefined && (
					<Button type="button" variant="outline" size="sm" onClick={onRetry}>
						{m.common_try_again()}
					</Button>
				)}
			</div>
			{content}
		</div>
	);
}
