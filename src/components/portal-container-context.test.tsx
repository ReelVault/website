import { afterEach, describe, expect, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * Every Base UI portal wrapper asks for the fullscreen container, and a grid
 * mounts several wrappers per card. All instances must share ONE document
 * `fullscreenchange` listener (bound lazily, removed at zero subscribers)
 * while each still observes the current `document.fullscreenElement`.
 */

ensureDom();

const { act, cleanup, render } = await import("@testing-library/react");
const { usePortalContainer } = await import("@/components/portal-container-context");

function Probe({ sink }: { sink: unknown[] }) {
	const container = usePortalContainer();
	sink.push(container);

	return null;
}

const originalAdd = document.addEventListener.bind(document);
const originalRemove = document.removeEventListener.bind(document);
let adds = 0;
let removes = 0;

document.addEventListener = ((type: string, ...rest: unknown[]) => {
	if (type === "fullscreenchange") adds += 1;
	(originalAdd as (...args: unknown[]) => void)(type, ...rest);
}) as typeof document.addEventListener;
document.removeEventListener = ((type: string, ...rest: unknown[]) => {
	if (type === "fullscreenchange") removes += 1;
	(originalRemove as (...args: unknown[]) => void)(type, ...rest);
}) as typeof document.removeEventListener;

afterEach(() => {
	cleanup();
	adds = 0;
	removes = 0;
});
registerDomSuite();

describe("portal container fullscreen subscription", () => {
	test("three portal instances share one document listener and all observe fullscreen changes", () => {
		const sink: unknown[] = [];
		const view = render(
			<>
				<Probe sink={sink} />
				<Probe sink={sink} />
				<Probe sink={sink} />
			</>,
		);

		expect(adds).toBe(1);
		expect(removes).toBe(0);

		const fullscreenElement = document.createElement("div");
		Object.defineProperty(document, "fullscreenElement", { value: fullscreenElement, configurable: true });
		try {
			// The document's own Event constructor (happy-dom's here) — the global one is Bun's.
			const EventCtor = document.defaultView?.Event;
			if (!EventCtor) throw new Error("test document has no Event constructor");
			act(() => {
				document.dispatchEvent(new EventCtor("fullscreenchange"));
			});

			expect(sink.at(-1)).toBe(fullscreenElement);
		} finally {
			Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });
		}

		view.unmount();
		expect(removes).toBe(1);
	});
});
