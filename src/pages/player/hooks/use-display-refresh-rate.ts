import { useEffect, useState } from "react";
import { noopCleanup } from "@/lib/detach";
import { estimateRefreshRate } from "../utils/player-fps";

const RAF_SAMPLE_COUNT = 12;
const MAX_SAMPLE_WINDOW_MS = 1000;

/**
 * Browsers do not expose the display refresh rate directly; a short rAF
 * sample is the only client-side signal. It stays undefined when the tab is
 * hidden or the timings are noisy, so no judder hint is shown in those cases.
 */
export function useDisplayRefreshRate(): number | undefined {
	const [refreshRate, setRefreshRate] = useState<number>();

	useEffect(() => {
		if (typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") return noopCleanup;

		let frameId = 0;
		let previous = 0;
		let startedAt = 0;
		const deltas: number[] = [];

		const sample = (now: number) => {
			if (startedAt === 0) startedAt = now;
			if (previous > 0) deltas.push(now - previous);
			previous = now;

			if (deltas.length < RAF_SAMPLE_COUNT && now - startedAt < MAX_SAMPLE_WINDOW_MS) {
				frameId = window.requestAnimationFrame(sample);

				return;
			}

			setRefreshRate(estimateRefreshRate(deltas));
		};

		frameId = window.requestAnimationFrame(sample);

		return () => window.cancelAnimationFrame(frameId);
	}, []);

	return refreshRate;
}
