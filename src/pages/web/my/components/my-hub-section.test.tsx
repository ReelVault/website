import { afterEach, describe, expect, mock, test } from "bun:test";

import { MyHubSection } from "@/pages/web/my/components/my-hub-section";
import { m } from "@/paraglide/messages";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** One section owns its own skeleton, retry and empty state, independent of the other rows. */

ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");

function queryState(overrides: Partial<Parameters<typeof MyHubSection>[0]["query"]> = {}) {
	return { isPending: false, isError: false, error: null, refetch: mock(() => Promise.resolve(null)), ...overrides };
}

function renderSection(query: ReturnType<typeof queryState>, isEmpty = false) {
	return render(
		<MyHubSection
			id="my-hub-test"
			title="Rated titles"
			query={query}
			isEmpty={isEmpty}
			emptyTitle={m.my_hub_rated_empty_title()}
			emptyDescription={m.my_hub_rated_empty_desc()}
			errorTitle={m.my_hub_rated_error()}
			skeleton={<div data-testid="skeleton" aria-busy="true" />}
		>
			<div data-testid="content" />
		</MyHubSection>,
	);
}

afterEach(cleanup);

registerDomSuite();

describe("my hub section states", () => {
	test("renders the skeleton while its query is pending", () => {
		const view = renderSection(queryState({ isPending: true }));

		expect(view.getByTestId("skeleton")).toBeTruthy();
		expect(view.queryByTestId("content")).toBeNull();
		expect(view.getByRole("heading", { name: "Rated titles" })).toBeTruthy();
	});

	test("keeps the cached rows under the refresh-failed note with retry when a refetch fails", () => {
		const query = queryState({ isError: true, error: null, data: { data: [1] } });
		const view = renderSection(query);

		expect(view.getByTestId("content")).toBeTruthy();
		expect(view.queryByText(m.my_hub_rated_error())).toBeNull();
		expect(view.getByRole("status").textContent).toBe(m.components_states_refresh_failed());

		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		expect(query.refetch).toHaveBeenCalledTimes(1);
	});

	test("a cold failure shows the error state without the refresh-failed note", () => {
		const query = queryState({ isError: true, error: null });
		const view = renderSection(query);

		expect(view.queryByText(m.components_states_refresh_failed())).toBeNull();
		expect(view.getByText(m.my_hub_rated_error())).toBeTruthy();
	});

	test("offers a retry that refetches only this section", () => {
		const query = queryState({ isError: true, error: null });
		const view = renderSection(query);

		expect(view.getByText(m.my_hub_rated_error())).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));
		expect(query.refetch).toHaveBeenCalledTimes(1);
	});

	test("uses the server envelope's empty result", () => {
		const view = renderSection(queryState(), true);

		expect(view.getByText(m.my_hub_rated_empty_title())).toBeTruthy();
		expect(view.getByText(m.my_hub_rated_empty_desc())).toBeTruthy();
		expect(view.queryByTestId("content")).toBeNull();
	});

	test("renders the server rows once the query succeeds", () => {
		const view = renderSection(queryState());

		expect(view.getByTestId("content")).toBeTruthy();
		expect(view.queryByTestId("skeleton")).toBeNull();
	});
});
