import { afterAll, afterEach, describe, expect, test } from "bun:test";

import type { LibraryWithRelations } from "@reelvault/sdk/common";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { LibraryIcon } = await import("@/components/library-icon");

afterEach(() => {
	cleanup();
});
afterAll(() => {
	unregisterDom();
});

function library(overrides: Partial<Pick<LibraryWithRelations, "type" | "icon">>) {
	return { id: "lib-1", type: "movies" as const, icon: null, ...overrides };
}

describe("LibraryIcon", () => {
	test("an uploaded icon renders the image, cache-busted with the stored value", () => {
		const view = render(<LibraryIcon library={library({ icon: "upload:2026-03-01T10:00:00.000Z" })} className="size-5" />);

		const image = view.container.querySelector("img");
		expect(image).not.toBeNull();
		expect(image?.getAttribute("alt")).toBe("");
		expect(image?.getAttribute("src")).toContain("/libraries/lib-1/icon");
		expect(image?.getAttribute("src")).toContain("v=upload");
	});

	test("a lucide value renders that built-in icon", async () => {
		const view = render(<LibraryIcon library={library({ icon: "lucide:gamepad-2" })} className="size-5" />);

		expect(view.container.querySelector("img")).toBeNull();
		await waitFor(() => expect(view.container.querySelector("svg.lucide-gamepad-2")).not.toBeNull());
	});

	test("without an icon the library type's default glyph renders", () => {
		const view = render(<LibraryIcon library={library({ type: "tv_shows", icon: null })} />);

		expect(view.container.querySelector("img")).toBeNull();
		expect(view.container.querySelector("svg.lucide-tv")).not.toBeNull();
	});
});
