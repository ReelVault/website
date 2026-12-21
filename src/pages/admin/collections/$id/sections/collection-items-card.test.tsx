import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The order card: without data its error state carries the retry the rest of
 * the app has; with rows present they render from the parent's cached state.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");
const { CollectionItemsCard } = await import("@/pages/admin/collections/$id/sections/collection-items-card");

const ITEMS = [{ id: "title-1", title: "Ordered Film", type: "movie" as const, releaseDate: "2020-01-01", images: [] }];

let retryCalls = 0;

afterEach(() => {
	retryCalls = 0;
	cleanup();
});

afterAll(async () => {
	await act(async () => {
		// Flush pending scheduler work before the DOM globals are removed.
	});
	cleanup();
	mock.restore();
	unregisterDom();
});

function renderCard(isError: boolean, hasData = false) {
	return render(
		<CollectionItemsCard
			orderItems={ITEMS}
			sortMode="manual"
			orderDirty={false}
			isLoading={false}
			isError={isError}
			hasData={hasData}
			isSubmitting={false}
			onRetry={() => {
				retryCalls++;
			}}
			onMoveItem={() => undefined}
		/>,
	);
}

describe("collection items card", () => {
	test("the error state offers a retry that refetches the order", () => {
		const view = renderCard(true);

		expect(view.getByText("Could not fetch collection titles. Try again.")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(retryCalls).toBe(1);
	});

	test("rows render when there is no error to report", () => {
		const view = renderCard(false);

		expect(view.getByText("Ordered Film")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("a failed refetch with cached data keeps the rows and shows no error", () => {
		const view = renderCard(true, true);

		expect(view.getByText("Ordered Film")).toBeTruthy();
		expect(view.queryByText("Could not fetch collection titles. Try again.")).toBeNull();
	});
});
