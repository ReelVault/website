import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { LibraryPathHealth } from "@reelvault/sdk";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { LibraryHealthNotice, LibraryPathHealthBadge } from "@/pages/admin/libraries/components/library-health-indicator";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The list and the editor show the same short health text; the full reason stays in the inline panel. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(cleanup);
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

function path(exists: boolean, watchStatus: "watching" | "unwatchable"): LibraryPathHealth {
	return { pathId: "path-1", path: "/media/movies", exists, isDirectory: true, watchStatus };
}

describe("library path health badges", () => {
	test("a missing path is marked Missing", () => {
		const view = render(<LibraryPathHealthBadge health={path(false, "watching")} />);

		expect(view.getByText("Missing")).toBeTruthy();
	});

	test("an unwatched path uses the short label", () => {
		const view = render(<LibraryPathHealthBadge health={path(true, "unwatchable")} />);

		expect(view.getByText("Not watched")).toBeTruthy();
		expect(view.container.textContent).not.toContain("rescanned on a timer");
	});

	test("a healthy path adds no badge", () => {
		const view = render(<LibraryPathHealthBadge health={path(true, "watching")} />);

		expect(view.container.textContent).toBe("");
	});
});

describe("library health notice", () => {
	test("shows nothing when all paths are usable", () => {
		const view = render(<LibraryHealthNotice count={0} />);

		expect(view.container.textContent).toBe("");
	});

	test("shows the count and a short explanation without an action", () => {
		const view = render(<LibraryHealthNotice count={2} />);

		expect(view.getByText("2 invalid")).toBeTruthy();
		expect(view.getByText("A missing path cannot be scanned; an unwatched path is rescanned on a timer.")).toBeTruthy();
		expect(view.queryByRole("button")).toBeNull();
	});

	test("opens the full details when an action is supplied", () => {
		const onOpenDetails = mock();
		const view = render(<LibraryHealthNotice count={1} onOpenDetails={onOpenDetails} />);

		fireEvent.click(view.getByRole("button", { name: "View path details" }));
		expect(onOpenDetails).toHaveBeenCalledTimes(1);
	});
});
