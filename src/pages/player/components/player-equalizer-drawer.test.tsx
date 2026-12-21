import { afterEach, describe, expect, mock, test } from "bun:test";

import { useRef } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The non-modal equalizer drawer: it carries the marker the player shortcuts
 * look for, focuses its first band slider on open, and returns focus to the
 * trigger that opened it on close.
 */

ensureDom();
overwriteGetLocale(() => "en");

function PanelStub() {
	return <div role="slider" tabIndex={0} aria-label="first band" aria-valuemin={-12} aria-valuemax={12} aria-valuenow={0} />;
}

await mock.module("@/pages/player/components/player-equalizer-panel", () => ({
	PlayerEqualizerPanel: PanelStub,
}));

const { PlayerEqualizerDrawer } = await import("@/pages/player/components/player-equalizer-drawer");
const { act, cleanup, render, waitFor } = await import("@testing-library/react");

function Harness({ open }: { open: boolean }) {
	const triggerRef = useRef<HTMLButtonElement | null>(null);

	return (
		<>
			<button type="button" ref={triggerRef}>
				settings
			</button>
			<PlayerEqualizerDrawer open={open} onOpenChange={mock()} finalFocusRef={triggerRef} />
		</>
	);
}

afterEach(cleanup);
registerDomSuite();

describe("player equalizer drawer focus", () => {
	test("marks the popup non-modal and focuses the first band slider on open", async () => {
		render(<Harness open />);

		await waitFor(() => {
			expect(document.querySelector("[data-player-nonmodal]")).not.toBeNull();
		});
		await waitFor(() => {
			expect(document.activeElement?.getAttribute("role")).toBe("slider");
		});
	});

	test("returns focus to the opening trigger on close", async () => {
		const view = render(<Harness open />);
		const trigger = view.getByRole("button", { name: "settings" });
		await waitFor(() => {
			expect(document.activeElement?.getAttribute("role")).toBe("slider");
		});

		act(() => {
			view.rerender(<Harness open={false} />);
		});

		await waitFor(() => {
			expect(document.activeElement).toBe(trigger);
		});
	});
});
