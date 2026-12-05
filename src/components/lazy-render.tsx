import { type ReactNode, useEffect, useRef } from "react";
import { useInView } from "react-intersection-observer";

// Heights of rendered wrappers, by caller key. A remounted list (back navigation) reserves the real
// height instead of the estimate, so the router's one-shot scroll restore lands on the same row.
const renderedHeights = new Map<string, number>();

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
		if (inView && heightKey !== undefined && nodeRef.current) renderedHeights.set(heightKey, nodeRef.current.offsetHeight);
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
