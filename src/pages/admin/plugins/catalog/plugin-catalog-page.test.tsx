import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The catalog detail page: a failed refetch with a cached catalog keeps the
 * entry detail mounted; the error state appears only without cached data.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useParams: () => ({ id: "plugin-1" }) });

const ENTRY = { id: "plugin-1", name: "Catalog Plugin" };

let catalogData: { plugins: unknown[] } | undefined;
let catalogError = false;
let refetchCalls = 0;

await mock.module("@/client/hooks/use-plugin-catalog", () => ({
	usePluginCatalog: () => ({
		catalog: catalogData?.plugins ?? [],
		catalogQuery: {
			isPending: false,
			data: catalogData,
			isError: catalogError,
			error: catalogError ? new Error("offline") : null,
			isSuccess: catalogData !== undefined && !catalogError,
			refetch: () => {
				refetchCalls++;

				return Promise.resolve();
			},
		},
		installPlugin: () => Promise.resolve(),
		uninstallPlugin: () => Promise.resolve(),
		isInstalling: false,
		isInstallingArchive: false,
		isUninstalling: false,
	}),
}));

await mock.module("@/client/hooks/use-admin-plugins", () => ({
	useAdminPlugins: () => ({ plugins: [] }),
}));

await mock.module("@/client/hooks/use-viewer", () => ({
	useViewer: () => ({ hasPermission: () => true }),
}));

function StubCatalogDetail({ entry }: { entry: { name: string } }) {
	return <div>{entry.name}</div>;
}

await mock.module("@/pages/admin/plugins/components/plugin-catalog-detail", () => ({
	PluginCatalogDetail: StubCatalogDetail,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: PluginCatalogPage } = await import("@/pages/admin/plugins/catalog/plugin-catalog-page");

afterEach(() => {
	catalogData = undefined;
	catalogError = false;
	refetchCalls = 0;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin catalog detail page", () => {
	test("a failed refetch with a cached catalog keeps the entry detail", () => {
		catalogData = { plugins: [ENTRY] };
		catalogError = true;
		const view = render(<PluginCatalogPage />);

		expect(view.getByText("Catalog Plugin")).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a cold failure still shows the error state with a retry", () => {
		catalogError = true;
		const view = render(<PluginCatalogPage />);

		expect(view.queryByText("Catalog Plugin")).toBeNull();
		expect(view.getByText("Could not load data")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetchCalls).toBe(1);
	});
});
