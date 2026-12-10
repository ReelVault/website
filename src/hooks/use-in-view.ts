import { useEffect, useState } from "react";

interface UseInViewOptions {
	rootMargin?: string;
	triggerOnce?: boolean;
	skip?: boolean;
}

interface UseInViewResult {
	ref: (node: Element | null) => void;
	inView: boolean;
}

/**
 * Native IntersectionObserver replacement for the subset of
 * react-intersection-observer this app used: `ref`, `inView`, `rootMargin`,
 * `triggerOnce` and `skip`. With `triggerOnce` the flag latches on the first
 * intersection; otherwise it follows the element in and out of view.
 */
export function useInView({ rootMargin = "0px", triggerOnce = false, skip = false }: UseInViewOptions = {}): UseInViewResult {
	const [node, setNode] = useState<Element | null>(null);
	const [inView, setInView] = useState(false);

	useEffect(() => {
		let observer: IntersectionObserver | undefined;

		if (node && !skip) {
			observer = new IntersectionObserver(
				(entries) => {
					for (const entry of entries) {
						if (entry.isIntersecting) {
							setInView(true);
							if (triggerOnce) observer?.disconnect();
						} else if (!triggerOnce) {
							setInView(false);
						}
					}
				},
				{ rootMargin, threshold: 0 },
			);

			observer.observe(node);
		}

		return () => observer?.disconnect();
	}, [node, rootMargin, skip, triggerOnce]);

	return { ref: setNode, inView };
}
