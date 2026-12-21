import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Settings search narrows the section links and always leaves the page navigable. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const router = await import("@tanstack/react-router");

function TestLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
	return (
		<a href={to} className={className}>
			{children}
		</a>
	);
}

function TestOutlet() {
	return <div data-testid="outlet" />;
}

await mock.module("@tanstack/react-router", () => ({
	...router,
	Link: TestLink,
	Outlet: TestOutlet,
}));

const currentProfileModule = await import("@/client/hooks/use-current-profile");
await mock.module("@/client/hooks/use-current-profile", () => ({
	...currentProfileModule,
	useCurrentUser: () => ({ profile: { id: "profile-1", name: "Test Profile" }, isLoading: false }),
}));

const { default: UserSettingsLayout } = await import("@/pages/user/settings/settings-layout");

afterEach(() => {
	cleanup();
});

afterAll(() => {
	unregisterDom();
});

describe("user settings search UI", () => {
	test("filters the section links by keyword and restores them", async () => {
		const view = render(<UserSettingsLayout />);
		const search = view.getByLabelText(m.user_settings_search_aria());

		expect(view.getAllByRole("link")).toHaveLength(4);

		fireEvent.change(search, { target: { value: "audio" } });
		await waitFor(() => expect(view.getAllByRole("link")).toHaveLength(1));
		expect(view.getByRole("link", { name: m.user_settings_section_playback() }).getAttribute("href")).toBe("/settings/playback");

		fireEvent.change(search, { target: { value: "" } });
		await waitFor(() => expect(view.getAllByRole("link")).toHaveLength(4));
	});

	test("an empty result keeps the header and shows no section links", async () => {
		const view = render(<UserSettingsLayout />);
		const search = view.getByLabelText(m.user_settings_search_aria());

		fireEvent.change(search, { target: { value: "zzz-no-setting" } });
		await waitFor(() => expect(view.getByText(m.user_settings_search_empty_desc())).toBeTruthy());
		expect(view.queryAllByRole("link")).toHaveLength(0);
		expect(view.getByRole("heading", { name: m.user_profile_page_title() })).toBeTruthy();
	});

	test("keyboard focus lands on the search input and Escape clears it", () => {
		const view = render(<UserSettingsLayout />);
		const search = view.getByLabelText(m.user_settings_search_aria());

		fireEvent.keyDown(document, { key: "/" });
		expect(document.activeElement).toBe(search);

		fireEvent.change(search, { target: { value: "audio" } });
		fireEvent.keyDown(search, { key: "Escape" });
		expect((search as HTMLInputElement).value).toBe("");
	});
});
