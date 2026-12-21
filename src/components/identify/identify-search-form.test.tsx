import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const PROVIDER_ID_NAME = /Provider ID/;

let failed = false;
let refetches = 0;
const searches: string[] = [];

await mock.module("@/client/hooks/use-providers", () => ({
	useProviderConfigurations: () => ({
		data: failed ? undefined : [{ id: "tmdb", name: "TMDB", enabled: true }],
		isError: failed,
		error: failed ? new Error("providers read failed") : null,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { IdentifySearchForm } = await import("@/components/identify/identify-search-form");

function renderForm() {
	return render(
		<IdentifySearchForm
			initialTitle="Example"
			isSearching={false}
			onSearchByTitle={(title) => searches.push(`title:${title}`)}
			onSearchById={(providerId, externalId) => searches.push(`id:${providerId}:${externalId}`)}
		/>,
	);
}

afterEach(() => {
	cleanup();
	failed = false;
	refetches = 0;
	searches.length = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("identify search form", () => {
	test("a failed provider read explains itself in provider-ID mode and offers a retry", () => {
		failed = true;
		const view = renderForm();

		fireEvent.click(view.getByRole("button", { name: PROVIDER_ID_NAME }));

		expect(view.getByText("Could not fetch the providers.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
		expect(searches).toEqual([]);
	});

	test("a successful provider read leaves the provider-ID mode unchanged", () => {
		const view = renderForm();

		fireEvent.click(view.getByRole("button", { name: PROVIDER_ID_NAME }));

		expect(view.queryByText("Could not fetch the providers.")).toBeNull();
		expect(view.getByText("Select a service…")).toBeTruthy();
	});
});
