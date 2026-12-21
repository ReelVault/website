import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** A fresh entry has nowhere in-app to go back to; the Back button stays hidden until history exists. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const back = mock(() => undefined);
await mockRouter({ useRouter: () => ({ history: { back } }) });

const { NotFoundScreen } = await import("@/components/router/not-found-screen");

afterEach(() => {
	cleanup();
	back.mockClear();
});

afterAll(() => {
	unregisterDom();
});

describe("NotFoundScreen landmark", () => {
	test("standalone it is the page's only main and carries the shared anchor", () => {
		const view = render(<NotFoundScreen />);

		const mains = view.container.querySelectorAll("main");
		expect(mains).toHaveLength(1);
		expect(mains[0]?.id).toBe("main-content");
		expect(mains[0]?.getAttribute("tabindex")).toBe("-1");
	});

	test("inside a layout landmark it nests without a second main", async () => {
		const { MainLandmarkScope } = await import("@/components/router/main-landmark-scope");
		const view = render(
			<main id="main-content" tabIndex={-1}>
				<MainLandmarkScope>
					<NotFoundScreen />
				</MainLandmarkScope>
			</main>,
		);

		expect(view.container.querySelectorAll("main")).toHaveLength(1);
		expect(view.container.querySelector("main")?.id).toBe("main-content");
	});
});

describe("NotFoundScreen back button", () => {
	test("a fresh entry shows no Back button, only the way home", () => {
		const view = render(<NotFoundScreen />);

		expect(window.history.length).toBe(1);
		expect(view.queryByRole("button", { name: m.common_back() })).toBeNull();
		expect(view.getByRole("link", { name: m.components_go_home() })).toBeTruthy();
	});

	test("with in-app history the Back button returns via the router history", () => {
		window.history.pushState({}, "", "/first");
		window.history.pushState({}, "", "/second");
		const view = render(<NotFoundScreen />);

		view.getByRole("button", { name: m.common_back() }).click();
		expect(back).toHaveBeenCalledTimes(1);
	});
});
