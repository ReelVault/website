import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Accent choices are local per profile and only remap existing theme tokens. */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, render } = await import("@testing-library/react");
const { useProfileAccent } = await import("@/client/hooks/use-profile-accent");
const { WebDisplayPreferences } = await import("@/components/profile-preferences/web-display-preferences");
const { applyProfileAccent, DEFAULT_PROFILE_ACCENT, getProfileAccent, PROFILE_ACCENTS, setProfileAccent } = await import(
	"@/utils/profile-accent"
);

const RAW_COLOR_PATTERN = /oklch\(|#[0-9a-f]{3,8}\b/i;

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

function AccentHarness({ profileId }: { profileId: string }) {
	const accent = useProfileAccent(profileId);

	return <span data-testid="accent">{accent}</span>;
}

afterEach(() => {
	cleanup();
	values.clear();
	delete document.documentElement.dataset.accent;
});

afterAll(() => {
	if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
	else Object.defineProperty(globalThis, "localStorage", { value: originalLocalStorage, configurable: true, writable: true });
	unregisterDom();
});

describe("per-profile accent", () => {
	test("persists per profile and ignores unknown choices", () => {
		expect(getProfileAccent("profile-1")).toBe(DEFAULT_PROFILE_ACCENT);

		setProfileAccent("profile-1", "blue");
		expect(values.get("reelvault:ui:accent:profile-1")).toBe("blue");
		expect(getProfileAccent("profile-1")).toBe("blue");
		expect(getProfileAccent("profile-2")).toBe(DEFAULT_PROFILE_ACCENT);

		values.set("reelvault:ui:accent:profile-1", "violet");
		expect(getProfileAccent("profile-1")).toBe(DEFAULT_PROFILE_ACCENT);
		expect(PROFILE_ACCENTS).toEqual(["default", "blue", "amber", "rose"]);
	});

	test("sets the root token and leaves the default unchanged", () => {
		applyProfileAccent("rose");
		expect(document.documentElement.dataset.accent).toBe("rose");

		applyProfileAccent(DEFAULT_PROFILE_ACCENT);
		expect(document.documentElement.dataset.accent).toBeUndefined();
	});

	test("CSS only remaps existing theme colours", () => {
		const css = readFileSync(join(import.meta.dir, "../styles/globals.css"), "utf8");
		const accentBlock = css.slice(css.indexOf("/* Per-profile accent"), css.indexOf("@media (width >= 80rem)"));

		expect(accentBlock).toContain('html[data-accent="blue"]');
		expect(accentBlock).toContain("--primary: var(--info)");
		expect(accentBlock).toContain("--ring: var(--info)");
		expect(accentBlock).toContain("--primary: var(--warning)");
		expect(accentBlock).toContain("--primary: var(--destructive)");
		expect(accentBlock).not.toMatch(RAW_COLOR_PATTERN);
	});

	test("mounted views follow the stored choice", () => {
		const view = render(<AccentHarness profileId="profile-1" />);
		expect(view.getByTestId("accent").textContent).toBe("default");

		act(() => {
			setProfileAccent("profile-1", "amber");
		});
		expect(view.getByTestId("accent").textContent).toBe("amber");
	});

	test("the settings palette shows the active accent", () => {
		setProfileAccent("profile-1", "blue");
		const view = render(<WebDisplayPreferences profileId="profile-1" />);

		expect(view.getByText(m.settings_accent_color())).toBeTruthy();
		expect(view.getByText(m.settings_accent_blue())).toBeTruthy();
	});
});
