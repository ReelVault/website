import { afterEach, describe, expect, mock, test } from "bun:test";

import type { SystemSettingItemView, SystemSettingsGrouped } from "@reelvault/sdk";
import { cloneElement, type ReactElement, useState } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom } from "@/test-utils/register-dom";

/** Editing a setting must survive the parent re-render caused by the settings search. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

interface ConfirmProps {
	trigger: ReactElement<{ onClick?: () => void }>;
	onConfirm: () => unknown;
	confirmLabel: string;
}

function MockConfirmAction({ trigger, onConfirm, confirmLabel }: ConfirmProps) {
	const [open, setOpen] = useState(false);

	return (
		<div>
			{cloneElement(trigger, { onClick: () => setOpen(true) })}
			{open ? (
				<button type="button" onClick={() => onConfirm()}>
					{confirmLabel}
				</button>
			) : null}
		</div>
	);
}

function noop() {
	// No action needed in this test mock.
}

function NoopPluginTabs() {
	return null;
}

await mock.module("@/components/confirm-action", () => ({ ConfirmAction: MockConfirmAction }));

const guardModule = await import("@/hooks/use-unsaved-changes-guard");
await mock.module("@/hooks/use-unsaved-changes-guard", () => ({
	...guardModule,
	useUnsavedChangesGuard: () => ({ leaveRequested: false, answerLeave: noop }),
}));

const tabHostModule = await import("@/plugin-host/tab-host");
await mock.module("@/plugin-host/tab-host", () => ({
	...tabHostModule,
	PluginTabTriggers: NoopPluginTabs,
	PluginTabContents: NoopPluginTabs,
}));

const router = await import("@tanstack/react-router");
let currentTab = "resources";
await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => mock(noop),
	useSearch: () => ({ tab: currentTab }),
}));

// The workers slice chunk fails its first import and loads on retry
// (Bun resolves later imports of the mocked module to the empty namespace).
let workerSliceAttempts = 0;
await mock.module("@/pages/admin/settings/components/settings-i18n-workers", () => {
	workerSliceAttempts++;
	if (workerSliceAttempts === 1) throw new Error("chunk load failed");

	return {};
});

function item(key: string, value: unknown, overrides: Partial<SystemSettingItemView> = {}): SystemSettingItemView {
	return { key, group: "resources", type: typeof value, value, default: value, isCustom: false, ...overrides };
}

function makeSettings(value: string): SystemSettingsGrouped {
	return {
		resources: [item("custom.testSetting", value, { type: "string", default: "from-server" })],
		workers: [],
		streaming: [],
		scanning: [],
		images: [],
		markers: [],
		trickplay: [],
		playback_defaults: [],
		downloads: [],
		network: [],
		system: [],
	};
}

// A fresh response object on every render models a background refetch with the same payload.
let currentValue = "from-server";
let settingsAvailable = true;
let settingsError: Error | null = null;
let settingsRefetchCalls = 0;
const settingsHook = await import("@/client/hooks/use-admin-settings");
await mock.module("@/client/hooks/use-admin-settings", () => ({
	...settingsHook,
	useAdminSettings: () => {
		let settings: SystemSettingsGrouped | undefined = makeSettings(currentValue);
		if (currentTab === "workers") {
			settings = { ...settings, workers: [item("custom.workerSetting", "from-server", { type: "string", group: "workers" })] };
		}
		if (!settingsAvailable) settings = undefined;

		return {
			settings,
			isLoading: false,
			isFetching: false,
			error: settingsError,
			refetch: () => {
				settingsRefetchCalls++;

				return Promise.resolve();
			},
			updateSettings: (updates: Record<string, unknown>) => {
				currentValue = String(updates["custom.testSetting"]);

				return Promise.resolve(makeSettings(currentValue));
			},
			isUpdating: false,
			resetSettings: () => Promise.resolve(),
			isResetting: false,
			exportSettings: () => Promise.resolve({}),
			importSettings: () => Promise.resolve(),
			isImporting: false,
		};
	},
}));

let currentResetNotice: { resetKeys: string[]; detectedAt: string } | null = null;
const acknowledgeResetNotice = mock(() => Promise.resolve({ success: true }));
await mock.module("@/client/hooks/use-admin-settings-reset-notice", () => ({
	useAdminSettingsResetNotice: () => ({
		notice: currentResetNotice,
		isLoading: false,
		acknowledge: acknowledgeResetNotice,
		isAcknowledging: false,
	}),
}));

const { default: AdminSettingsPage } = await import("@/pages/admin/settings/settings-page");

// Preload the resources tab slice so the panel's dynamic import resolves from
// the module cache instead of parsing the slice graph inside the waitFor
// budget below (which flakes under full-suite contention).
await import("./components/settings-i18n-resources");

afterEach(() => {
	cleanup();
	currentTab = "resources";
	settingsAvailable = true;
	settingsError = null;
	settingsRefetchCalls = 0;
	currentResetNotice = null;
	acknowledgeResetNotice.mockClear();
});

describe("admin settings search UI", () => {
	test("keeps an unsaved edit while searching and re-seeds after a save", async () => {
		currentValue = "from-server";
		const view = render(<AdminSettingsPage />);
		const field = () => view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.testSetting" })) as HTMLInputElement;

		await waitFor(() => expect(field()).toBeTruthy());
		fireEvent.change(field(), { target: { value: "my edit" } });
		// The form store update may land on a later React flush; the same value is still asserted.
		await waitFor(() => expect(field().value).toBe("my edit"));

		fireEvent.change(view.getByPlaceholderText(m.admin_settings_search_placeholder()), { target: { value: "testSetting" } });
		expect(field().value).toBe("my edit");

		fireEvent.click(view.getByRole("button", { name: m.common_save_changes() }));
		await waitFor(() => expect(currentValue).toBe("my edit"));
		view.rerender(<AdminSettingsPage />);
		await waitFor(() => expect(field().value).toBe("my edit"));

		currentValue = "from-server-again";
		view.rerender(<AdminSettingsPage />);
		await waitFor(() => expect(field().value).toBe("from-server-again"));
	});

	// A failed refetch with the settings still cached must not swap the tabs
	// (and the unsaved group edits in them) for the error screen: the form
	// stays under a retry banner.
	test("a failed refetch with cached settings keeps the unsaved edit under a retry banner", async () => {
		currentValue = "from-server";
		const view = render(<AdminSettingsPage />);
		const field = () => view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.testSetting" })) as HTMLInputElement;

		await waitFor(() => expect(field()).toBeTruthy());
		fireEvent.change(field(), { target: { value: "my edit" } });
		await waitFor(() => expect(field().value).toBe("my edit"));

		settingsError = new Error("refetch failed");
		view.rerender(<AdminSettingsPage />);

		await waitFor(() => expect(view.getByText(m.admin_settings_failed_to_fetch())).toBeTruthy());
		expect(field().value).toBe("my edit");

		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		await waitFor(() => expect(settingsRefetchCalls).toBe(1));
	});

	test("a failed settings read without cached data shows the full error state", async () => {
		settingsAvailable = false;
		settingsError = new Error("load failed");
		const view = render(<AdminSettingsPage />);

		await waitFor(() => expect(view.getByText(m.components_states_failed_to_load())).toBeTruthy());
		expect(view.queryByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.testSetting" }))).toBeNull();
	});

	// A failed slice chunk must not spin forever: the error state offers a
	// retry, and the retry (fresh import) loads the tab.
	test("a failed settings slice shows an error state and the retry loads the tab", async () => {
		currentTab = "workers";
		const view = render(<AdminSettingsPage />);

		await waitFor(() => expect(view.getByText(m.components_states_failed_to_load())).toBeTruthy());
		expect(view.queryByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.workerSetting" }))).toBeNull();

		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));

		await waitFor(() => expect(view.getByLabelText(m.admin_settings_unknown_setting_label({ key: "custom.workerSetting" }))).toBeTruthy());
		expect(view.queryByText(m.components_states_failed_to_load())).toBeNull();
	});
});

describe("admin settings reset notice", () => {
	test("lists reset keys after rollback and acknowledges the notice", async () => {
		currentResetNotice = { resetKeys: ["future.setting"], detectedAt: "2026-01-01T12:00:00.000Z" };
		const view = render(<AdminSettingsPage />);

		await waitFor(() => expect(view.getByText(m.admin_settings_reset_notice_title())).toBeTruthy());
		expect(view.getByText("future.setting")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: m.admin_settings_reset_notice_dismiss() }));
		expect(acknowledgeResetNotice).toHaveBeenCalledTimes(1);
	});
});
