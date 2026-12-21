import { afterAll, describe, expect, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The remembered-height map is module-level and survives unmounts (that is its
 * purpose for back-navigation), so it must stay bounded: once more than the
 * cap of distinct keys has rendered, the oldest key falls back to the
 * caller's `minHeight` estimate while recent keys keep their real height.
 * happy-dom has no layout, so every rendered height here is 0 — distinct from
 * the 340 estimate, which is exactly what the assertions key on.
 */

ensureDom();

const { act, cleanup, render } = await import("@testing-library/react");
const { LazyRender } = await import("@/components/lazy-render");

type ObserverCallback = (entries: Array<{ isIntersecting: boolean; target: Element }>) => void;

class StubIntersectionObserver {
	static fireOnObserve = true;
	static instances: StubIntersectionObserver[] = [];

	readonly callback: ObserverCallback;

	constructor(callback: ObserverCallback) {
		this.callback = callback;
		StubIntersectionObserver.instances.push(this);
	}

	observe(target: Element): void {
		if (StubIntersectionObserver.fireOnObserve) this.callback([{ isIntersecting: true, target }]);
	}

	unobserve(): void {
		// Stub: trigger-once disconnect is driven by the callback latch in useInView.
	}

	disconnect(): void {
		// Stub: see unobserve.
	}

	flush(target: Element): void {
		this.callback([{ isIntersecting: true, target }]);
	}
}

Object.defineProperty(globalThis, "IntersectionObserver", { value: StubIntersectionObserver, configurable: true });

afterAll(() => {
	Reflect.deleteProperty(globalThis, "IntersectionObserver");
});
registerDomSuite();

const CAP = 1024;

function renderKeyed(key: string) {
	return render(
		<LazyRender heightKey={key} minHeight={340}>
			{() => <span>content:{key}</span>}
		</LazyRender>,
	);
}

describe("LazyRender remembered heights", () => {
	test("evicts the oldest keys past the cap and keeps recent ones", () => {
		// First key renders (and remembers height 0), then the cap is exceeded
		// with batches that unmount again — the module map must persist across
		// unmounts but drop the oldest entry.
		const first = renderKeyed("card-0");
		expect(first.getByText("content:card-0")).toBeTruthy();
		first.unmount();

		for (let start = 1; start <= CAP; start += 200) {
			const batch = render(
				Array.from({ length: Math.min(200, CAP + 1 - start) }, (_, index) => {
					const key = `card-${start + index}`;

					return (
						<LazyRender key={key} heightKey={key} minHeight={340}>
							{() => <span>content:{key}</span>}
						</LazyRender>
					);
				}),
			);
			batch.unmount();
		}
		cleanup();

		// Hold intersection: remounted wrappers show their reserved placeholder.
		StubIntersectionObserver.fireOnObserve = false;
		StubIntersectionObserver.instances.length = 0;

		// card-0 was evicted: reserved height falls back to the 340 estimate.
		const evicted = renderKeyed("card-0");
		const evictedDiv = evicted.container.querySelector("div");
		expect(evictedDiv?.style.minHeight).toBe("340px");

		// The most recent key still reserves its remembered height (0 here).
		const recent = renderKeyed(`card-${CAP}`);
		const recentDiv = recent.container.querySelector("div");
		expect(recentDiv?.style.minHeight).toBe("0");

		// Intersection still mounts content identically for both.
		act(() => {
			if (recentDiv) {
				for (const instance of StubIntersectionObserver.instances) {
					instance.flush(recentDiv);
				}
			}
		});
		expect(recent.getByText(`content:card-${CAP}`)).toBeTruthy();

		evicted.unmount();
		recent.unmount();
		StubIntersectionObserver.fireOnObserve = true;
	});
});
