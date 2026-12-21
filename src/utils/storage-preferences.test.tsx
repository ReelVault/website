import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";

import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

import { createStoredPreference, resetStoredPreferences, type StoredPreference, useStoredPreference } from "./storage-preferences";

/** The factory carries the storage plumbing every device preference used to copy. */

beforeAll(() => {
	ensureDom();
});

const { act, cleanup, render } = await import("@testing-library/react");

beforeEach(() => {
	localStorage.clear();
});

afterEach(() => {
	cleanup();
	localStorage.clear();
});

afterAll(() => {
	unregisterDom();
});

function PreferenceHarness({ preference, profileId }: { preference: StoredPreference<{ view: string; size: number }>; profileId: string }) {
	const value = useStoredPreference(preference, profileId);

	return <span data-testid="value">{`${value.view}:${value.size}`}</span>;
}

function objectPreference() {
	return createStoredPreference<{ view: string; size: number }>({
		keyPrefix: "reelvault:test:object:",
		parse: (raw) => {
			if (!raw) return { view: "grid", size: 1 };

			try {
				const parsed: unknown = JSON.parse(raw);
				if (typeof parsed === "object" && parsed !== null) {
					const value = parsed as { view?: unknown; size?: unknown };

					return {
						view: typeof value.view === "string" ? value.view : "grid",
						size: typeof value.size === "number" ? value.size : 1,
					};
				}
			} catch {
				// Corrupt storage falls back to the default below.
			}

			return { view: "grid", size: 1 };
		},
		serialize: (value) => JSON.stringify(value),
		defaultValue: { view: "grid", size: 1 },
	});
}

describe("createStoredPreference", () => {
	test("round-trips a scoped value in the declared key and format", () => {
		const preference = objectPreference();

		expect(preference.get("profile-1")).toEqual({ view: "grid", size: 1 });

		preference.set({ view: "list", size: 3 }, "profile-1");

		expect(localStorage.getItem("reelvault:test:object:profile-1")).toBe('{"view":"list","size":3}');
		expect(preference.get("profile-1")).toEqual({ view: "list", size: 3 });
		expect(preference.get("profile-2")).toEqual({ view: "grid", size: 1 });

		preference.reset("profile-1");

		expect(localStorage.getItem("reelvault:test:object:profile-1")).toBeNull();
		expect(preference.get("profile-1")).toEqual({ view: "grid", size: 1 });
	});

	test("keeps snapshot identity until the stored string changes", () => {
		const preference = objectPreference();
		const first = preference.get("profile-1");

		expect(preference.get("profile-1")).toBe(first);

		localStorage.setItem("reelvault:test:object:profile-1", '{"view":"list","size":2}');
		const next = preference.get("profile-1");

		expect(next).not.toBe(first);
		expect(next).toEqual({ view: "list", size: 2 });
		expect(preference.get("profile-1")).toBe(next);
	});

	test("corrupt stored values fall back through parse", () => {
		const preference = objectPreference();

		localStorage.setItem("reelvault:test:object:profile-1", "{broken");

		expect(preference.get("profile-1")).toEqual({ view: "grid", size: 1 });
	});

	test("notifies subscribers on set and reset, and stops after unsubscribe", () => {
		const preference = objectPreference();
		let calls = 0;
		const unsubscribe = preference.subscribe(() => {
			calls += 1;
		});

		preference.set({ view: "list", size: 1 }, "profile-1");
		preference.reset("profile-1");
		expect(calls).toBe(2);

		unsubscribe();
		preference.set({ view: "list", size: 1 }, "profile-1");
		expect(calls).toBe(2);
	});

	test("cross-tab storage events for the prefix notify subscribers", () => {
		const preference = objectPreference();
		let calls = 0;
		const unsubscribe = preference.subscribe(() => {
			calls += 1;
		});

		const matching = new window.Event("storage");
		Object.defineProperty(matching, "key", { value: "reelvault:test:object:profile-1" });
		window.dispatchEvent(matching);
		expect(calls).toBe(1);

		const other = new window.Event("storage");
		Object.defineProperty(other, "key", { value: "reelvault:test:other:profile-1" });
		window.dispatchEvent(other);
		expect(calls).toBe(1);

		unsubscribe();
	});

	test("a global key store ignores scope and matches its exact key cross-tab", () => {
		const preference = createStoredPreference<boolean>({
			key: "reelvault:test:global",
			parse: (raw) => raw === "true",
			serialize: (value) => String(value),
			defaultValue: false,
		});

		preference.set(true, "profile-1");

		expect(localStorage.getItem("reelvault:test:global")).toBe("true");
		expect(preference.get()).toBe(true);

		preference.reset("profile-1");
		expect(preference.get()).toBe(false);
		expect(localStorage.getItem("reelvault:test:global")).toBeNull();
	});

	test("defaultScope resolves the key when no scope is given", () => {
		const preference = createStoredPreference<number>({
			keyPrefix: "reelvault:test:scoped:",
			defaultScope: "guest",
			parse: (raw) => (raw === null ? 10 : Number.parseInt(raw, 10) || 10),
			serialize: (value) => String(value),
			defaultValue: 10,
		});

		preference.set(30);

		expect(localStorage.getItem("reelvault:test:scoped:guest")).toBe("30");
		expect(preference.get()).toBe(30);
		expect(preference.get("profile-1")).toBe(10);
	});

	test("isValid rejects writes without storing or announcing", () => {
		const preference = createStoredPreference<number>({
			keyPrefix: "reelvault:test:valid:",
			parse: (raw) => Number.parseInt(raw ?? "", 10) || 0,
			serialize: (value) => String(value),
			defaultValue: 0,
			isValid: (value) => value > 0,
		});
		let calls = 0;
		const unsubscribe = preference.subscribe(() => {
			calls += 1;
		});

		preference.set(-1, "profile-1");

		expect(localStorage.getItem("reelvault:test:valid:profile-1")).toBeNull();
		expect(calls).toBe(0);

		unsubscribe();
	});

	test("resetMode default writes the serialized default instead of dropping the key", () => {
		const preference = createStoredPreference<string>({
			key: "reelvault:test:resetDefault",
			parse: (raw) => raw ?? "fit",
			serialize: (value) => value,
			defaultValue: "fit",
			resetMode: "default",
		});

		preference.set("zoom");
		preference.reset();

		expect(localStorage.getItem("reelvault:test:resetDefault")).toBe("fit");
		expect(preference.get()).toBe("fit");
	});

	test("resetStoredPreferences resets every given store for the scope only", () => {
		const first = objectPreference();
		const second = createStoredPreference<boolean>({
			keyPrefix: "reelvault:test:object:",
			parse: (raw) => raw === "true",
			serialize: (value) => String(value),
			defaultValue: false,
		});

		first.set({ view: "list", size: 9 }, "profile-1");
		first.set({ view: "list", size: 9 }, "profile-2");
		second.set(true, "profile-1");

		resetStoredPreferences("profile-1", [first, second]);

		expect(first.get("profile-1")).toEqual({ view: "grid", size: 1 });
		expect(second.get("profile-1")).toBe(false);
		expect(first.get("profile-2")).toEqual({ view: "list", size: 9 });
	});

	test("useStoredPreference follows writes and scope changes", () => {
		const preference = objectPreference();
		preference.set({ view: "list", size: 1 }, "profile-1");

		const view = render(<PreferenceHarness preference={preference} profileId="profile-1" />);
		expect(view.getByTestId("value").textContent).toBe("list:1");

		view.rerender(<PreferenceHarness preference={preference} profileId="profile-2" />);
		expect(view.getByTestId("value").textContent).toBe("grid:1");

		act(() => {
			preference.set({ view: "grid", size: 5 }, "profile-2");
		});
		expect(view.getByTestId("value").textContent).toBe("grid:5");
	});
});
