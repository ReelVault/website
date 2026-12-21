import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ComponentProps } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** A failed refetch must not replace a row that is still in the query cache. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

const { cleanup, render } = await import("@testing-library/react");

function StubPosterRow({ items }: { items: unknown[] }) {
	return <div data-testid="poster-row">{items.length}</div>;
}
function StubPosterRowSkeleton() {
	return <div data-testid="poster-skeleton" />;
}

await mock.module("@/components/cards/poster-row", () => ({
	PosterRow: StubPosterRow,
	PosterRowSkeleton: StubPosterRowSkeleton,
}));

const { DetailsRail } = await import("@/pages/web/details/components/details-rail");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

type RailItem = ComponentProps<typeof DetailsRail>["items"][number];

const ITEMS: RailItem[] = [{ id: "a", title: "Alpha", type: "movie", releaseDate: "2020-01-01" }];

function noop() {
	// No action needed in this test mock.
}

function renderRail(overrides: Partial<Parameters<typeof DetailsRail>[0]> = {}) {
	return render(
		<DetailsRail
			title="Related"
			items={ITEMS}
			isLoading={false}
			isError={false}
			hasData={false}
			onRetry={noop}
			errorMessage="Related titles failed"
			loadingLabel="Loading related"
			{...overrides}
		/>,
	);
}

describe("details rail states", () => {
	test("shows the error state when the query failed without data", () => {
		const view = renderRail({ isError: true });

		expect(view.getByText("Related titles failed")).toBeTruthy();
		expect(view.queryByTestId("poster-row")).toBeNull();
	});

	test("keeps the cached row when a refetch fails with data present", () => {
		const view = renderRail({ isError: true, hasData: true });

		expect(view.getByTestId("poster-row")).toBeTruthy();
		expect(view.queryByText("Related titles failed")).toBeNull();
	});
});
