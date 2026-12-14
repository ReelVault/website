import type { ReactNode } from "react";
import { AppErrorState } from "@/components/app-states";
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
 * settled data, so a section never guesses from `undefined`. Callers keep their
 * own wrappers (headings, cards) by passing them through the slots.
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

	if (isError) {
		return errorSlot ?? <AppErrorState title={errorTitle} description={errorDescription} error={error} onRetry={onRetry} />;
	}

	if (data === undefined || isEmpty?.(data)) return empty ?? null;

	return children(data);
}
