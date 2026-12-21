import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The repositories page must tell a pending or failed read from an empty
 * catalog: "No repositories yet" only after a successful answer.
 */

ensureDom();
overwriteGetLocale(() => "en");

type RepositoriesState = "pending" | "error" | "empty" | "error-with-cache";

let state: RepositoriesState = "empty";
let refetchCalls = 0;

const noop = () => Promise.resolve();

const cachedRepository = {
	id: "repo-1",
	name: "Main catalog",
	url: "https://plugins.example.com/index.json",
	enabled: true,
	hasToken: false,
	lastRefreshedAt: null,
	lastErrorCode: null,
};

await mock.module("@/client/hooks/use-plugin-catalog", () => ({
	usePluginCatalog: () => ({
		repositories: state === "error-with-cache" ? [cachedRepository] : [],
		repositoriesQuery: {
			data: state === "error-with-cache" ? [cachedRepository] : undefined,
			isPending: state === "pending",
			isError: state === "error" || state === "error-with-cache",
			error: state === "error" || state === "error-with-cache" ? new Error("repositories fetch failed") : null,
			refetch: () => {
				refetchCalls++;

				return Promise.resolve();
			},
		},
		createRepository: noop,
		updateRepository: noop,
		deleteRepository: noop,
		refreshRepository: noop,
		isCreatingRepository: false,
		isUpdatingRepository: false,
		isDeletingRepository: false,
		isRefreshingRepository: false,
	}),
}));

function MockAdminEditorPage({ title, children }: { title?: ReactNode; children?: ReactNode }) {
	return (
		<div>
			<h1>{title}</h1>
			{children}
		</div>
	);
}

function MockAdminSection({ title, children }: { title?: ReactNode; children?: ReactNode }) {
	return (
		<section>
			<h2>{title}</h2>
			{children}
		</section>
	);
}

await mock.module("@/pages/admin/admin-ui", () => ({
	AdminEditorPage: MockAdminEditorPage,
	AdminSection: MockAdminSection,
	AdminFormSection: MockAdminSection,
}));

await mock.module("./components/plugin-repository-form", () => ({ PluginRepositoryForm: () => null }));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: PluginRepositoriesPage } = await import("./plugin-repositories-page");

beforeEach(() => {
	state = "empty";
	refetchCalls = 0;
});
afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin repositories page", () => {
	test("while the first read is pending it shows loading, not the empty state", () => {
		state = "pending";
		const view = render(<PluginRepositoriesPage />);

		expect(view.getByText("Loading plugins…")).toBeTruthy();
		expect(view.queryByText("No repositories yet. Add the first one to browse the catalog.")).toBeNull();
	});

	test("a failed read shows an error with a retry, not the empty state", async () => {
		state = "error";
		const view = render(<PluginRepositoriesPage />);

		expect(view.getByText("Could not fetch plugin repositories")).toBeTruthy();
		expect(view.queryByText("No repositories yet. Add the first one to browse the catalog.")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});

	test("a failed refetch with cached repositories keeps the rows, not the error state", () => {
		state = "error-with-cache";
		const view = render(<PluginRepositoriesPage />);

		expect(view.getByText("Main catalog")).toBeTruthy();
		expect(view.queryByText("Could not fetch plugin repositories")).toBeNull();
	});

	test("a successful empty answer still reads as the empty state", () => {
		const view = render(<PluginRepositoriesPage />);

		expect(view.getByText("No repositories yet. Add the first one to browse the catalog.")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});
});
