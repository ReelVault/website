import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import { reelvault } from "@/client/client";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The media-file assignment flow is one panel shared by the dialog and the page;
 * both must send the same provider/library payloads.
 */

ensureDom();
overwriteGetLocale(() => "en");

const originalSearch = reelvault.providers.lookup.bind(reelvault.providers);
const originalGetAll = reelvault.metadata.getAll.bind(reelvault.metadata);

beforeEach(() => {
	reelvault.providers.lookup = () => Promise.resolve([]);
	reelvault.metadata.getAll = () => Promise.resolve({ page: 1, limit: 15, total: 0, totalPages: 0, hasMore: false, data: [] });
});

afterEach(cleanup);

afterAll(() => {
	reelvault.providers.lookup = originalSearch;
	reelvault.metadata.getAll = originalGetAll;
	unregisterDom();
});

describe("the shared reassign panel", () => {
	test("both source tabs render on the page", async () => {
		const view = render(
			<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
				<ReassignMediaFilePanel
					mediaFileId="file-1"
					fileName="Movie.Name.2024.mkv"
					mediaType="movie"
					variant="page"
					onSuccess={() => undefined}
				/>
			</QueryClientProvider>,
		);

		expect(view.getByText("Search TMDB (new metadata)")).toBeTruthy();
		expect(view.getByText("Pick from the library")).toBeTruthy();
		await waitFor(() => expect(view.getAllByText("No results in TMDB").length).toBeGreaterThan(0));
	});
});
