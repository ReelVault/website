import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** UI scale is local per profile and reaches the document through one root token. */

beforeAll(() => {
	ensureDom();
	overwriteGetLocale(() => "en");
});

const { act, cleanup, render } = await import("@testing-library/react");
const { applyUiScale, getUiScale, setUiScale, UI_SCALES } = await import("@/utils/interface-scale");
const { useUiScale } = await import("@/client/hooks/use-interface-scale");
const { WebDisplayPreferences } = await import("@/components/profile-preferences/web-display-preferences");

const originalLocalStorage: unknown = Reflect.get(globalThis, "localStorage");
const values = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
	configurable: true,
	writable: true,
	value: {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
		removeItem: (key: string) => values.delete(key),
	},
});

function ScaleHarness({ profileId }: { profileId: string }) {
	const scale = useUiScale(profileId);

	return <span data-testid="scale">{scale}</span>;
}

afterEach(() => {
	cleanup();
	values.clear();
});

afterAll(() => {
	if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
	else Object.defineProperty(globalThis, "localStorage", { value: originalLocalStorage, configurable: true, writable: true });
	unregisterDom();
});

describe("per-profile interface scale", () => {
	test("persists only for the active profile and rejects unknown values", () => {
		expect(getUiScale("profile-1")).toBe(100);

		setUiScale("profile-1", 125);
		expect(values.get("reelvault:ui:scale:profile-1")).toBe("125");
		expect(getUiScale("profile-1")).toBe(125);
		expect(getUiScale("profile-2")).toBe(100);

		values.set("reelvault:ui:scale:profile-1", "150");
		expect(getUiScale("profile-1")).toBe(100);
		expect(UI_SCALES).toEqual([90, 100, 110, 125]);
	});

	test("writes the root CSS token", () => {
		applyUiScale(110);
		expect(document.documentElement.style.getPropertyValue("--ui-scale")).toBe("1.1");

		applyUiScale(100);
		expect(document.documentElement.style.getPropertyValue("--ui-scale")).toBe("1");
	});

	test("updates mounted views from the same store", () => {
		const view = render(<ScaleHarness profileId="profile-1" />);
		expect(view.getByTestId("scale").textContent).toBe("100");

		act(() => {
			setUiScale("profile-1", 90);
		});
		expect(view.getByTestId("scale").textContent).toBe("90");
	});

	test("the settings select offers the scale values for this profile", () => {
		setUiScale("profile-1", 125);
		const view = render(<WebDisplayPreferences profileId="profile-1" />);

		expect(view.getByText(m.settings_interface_scale())).toBeTruthy();
		expect(view.getByText("125%")).toBeTruthy();
	});
});
