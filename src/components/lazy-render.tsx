import { type ReactNode, useEffect, useRef } from "react";

import { useInView } from "@/hooks/use-in-view";

// Heights of rendered wrappers, by caller key. A remounted list (back navigation) reserves the real
// height instead of the estimate, so the router's one-shot scroll restore lands on the same row.
// Bounded: without a cap every card ever rendered in the document keeps an entry for the tab's
// lifetime; the cap (~25 library pages of 40) keeps recent scroll-restore exact and lets older
// keys fall back to the caller's `minHeight` estimate, exactly like a first visit.
const MAX_RENDERED_HEIGHTS = 1024;
const renderedHeights = new Map<string, number>();

function rememberRenderedHeight(key: string, height: number): void {
	// Re-inserting refreshes recency, so eviction drops the least recently rendered keys first.
	renderedHeights.delete(key);
	renderedHeights.set(key, height);
	while (renderedHeights.size > MAX_RENDERED_HEIGHTS) {
		const oldest = renderedHeights.keys().next().value;
		if (oldest === undefined) break;
		renderedHeights.delete(oldest);
	}
}

export function LazyRender({
	children,
	className,
	rootMargin = "400px 0px",
	minHeight,
	heightKey,
}: {
	children: () => ReactNode;
	className?: string;
	rootMargin?: string;
	minHeight?: string | number;
	/** Remembers the rendered height under this key and reuses it as the placeholder height next time. */
	heightKey?: string;
}) {
	const { ref, inView } = useInView({
		triggerOnce: true,
		rootMargin,
	});
	const nodeRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		if (inView && heightKey !== undefined && nodeRef.current) rememberRenderedHeight(heightKey, nodeRef.current.offsetHeight);
	}, [inView, heightKey]);

	const reservedHeight = (heightKey === undefined ? undefined : renderedHeights.get(heightKey)) ?? minHeight;

	return (
		<div
			ref={(node) => {
				nodeRef.current = node;
				ref(node);
			}}
			className={className}
			// Lets a parent hide wrappers whose content rendered nothing (e.g. an empty dashboard shelf).
			data-rendered={inView || undefined}
			style={!inView && reservedHeight !== undefined ? { minHeight: reservedHeight } : undefined}
		>
			{inView ? children() : null}
		</div>
	);
}
