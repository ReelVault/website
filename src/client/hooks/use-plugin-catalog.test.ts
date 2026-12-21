import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { InstallCatalogPluginResponse, PluginValidationResult } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Plugin catalog failures carry stable server codes: validator diagnostics and
 * rollback load errors are never shown raw when the catalog has a message.
 */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const warnings: Array<{ message: string; description?: string }> = [];

await mock.module("@/utils/toast-facade", () => ({
	toast: {
		success: mock(),
		error: mock(),
		warning: (message: string, options?: { description?: string }) => {
			warnings.push({ message, ...(options?.description !== undefined ? { description: options.description } : {}) });
		},
	},
}));

let installResult: InstallCatalogPluginResponse = {
	pluginId: "plugin-1",
	version: "1.0.0",
	upgraded: true,
	direction: "upgrade",
	state: "enabled",
};
let validationResult: PluginValidationResult = { valid: true, issues: [] };

await mockClientResource({
	admin: {
		plugins: {
			getCatalog: () => Promise.resolve({ plugins: [], unavailableRepositories: [] }),
			listRepositories: () => Promise.resolve([]),
			list: () => Promise.resolve([]),
			installFromCatalog: () => Promise.resolve(installResult),
			validatePluginArchive: () => Promise.resolve(validationResult),
		},
	},
});

const { act, cleanup, renderHook } = await import("@testing-library/react");
const { usePluginCatalog } = await import("@/client/hooks/use-plugin-catalog");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
	warnings.length = 0;
	installResult = {
		pluginId: "plugin-1",
		version: "1.0.0",
		upgraded: true,
		direction: "upgrade",
		state: "enabled",
	};
	validationResult = { valid: true, issues: [] };
});

afterEach(() => {
	cleanup();
	queryClient.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin catalog translated failures", () => {
	test("a catalog install rollback translates errorCode instead of showing the raw load error", async () => {
		installResult = {
			pluginId: "plugin-1",
			version: "1.0.0",
			upgraded: true,
			direction: "upgrade",
			state: "rolled_back",
			error: "Raw load failure text",
			errorCode: "plugin.manifest_invalid",
		};
		const { result } = renderHook(() => usePluginCatalog(), { wrapper });

		await act(async () => {
			await result.current.installPlugin({ repositoryId: "repo-1", pluginId: "plugin-1" });
		});

		expect(warnings).toHaveLength(1);
		expect(warnings[0]?.description).toBe(m.plugin_manifest_invalid());
		expect(warnings[0]?.description).not.toBe("Raw load failure text");
	});

	test("an invalid archive with an unknown issue code shows the generic translated error, not the raw diagnostic", async () => {
		validationResult = {
			valid: false,
			issues: [
				{
					severity: "error",
					code: "stream.session_terminated",
					message: "Raw validator diagnostic",
				},
			],
		};
		const { result } = renderHook(() => usePluginCatalog(), { wrapper });

		await act(async () => {
			await result.current.installArchive([new File(["archive"], "broken.zip")]);
		});

		const entry = result.current.archiveEntries[0];
		expect(entry?.status).toBe("failed");
		expect(entry?.error).toBe(m.admin_plugins_upload_validation_failed({ reason: m.components_unknown_error() }));
		expect(entry?.error).not.toContain("Raw validator diagnostic");
	});
});
