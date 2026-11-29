import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import { reelvault } from "@/client/client";
import { buildLibraryReassignBody, buildProviderReassignBody } from "@/client/reassign-payloads";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { parseFileNameInitial } from "@/components/media-files/reassign-utils";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The media-file assignment flow is one panel shared by the dialog and the page;
 * both must send the same provider/library payloads.
 */

ensureDom();
overwriteGetLocale(() => "en");

const originalSearch = reelvault.providers.search.bind(reelvault.providers);
const originalGetAll = reelvault.metadata.getAll.bind(reelvault.metadata);

beforeEach(() => {
	reelvault.providers.search = () => Promise.resolve([]);
	reelvault.metadata.getAll = () => Promise.resolve({ page: 1, limit: 15, total: 0, totalPages: 0, hasMore: false, data: [] });
});

afterEach(cleanup);

afterAll(() => {
	reelvault.providers.search = originalSearch;
	reelvault.metadata.getAll = originalGetAll;
	unregisterDom();
});

describe("reassign payloads", () => {
	test("provider apply sends provider and external id, season and episode only for TV", () => {
		expect(buildProviderReassignBody("movie", "tmdb", "123", "2", "5")).toEqual({ providerId: "tmdb", externalId: "123" });
		expect(buildProviderReassignBody("tv_show", "tmdb", "123", "2", "5")).toEqual({
			providerId: "tmdb",
			externalId: "123",
			seasonNumber: 2,
			episodeNumber: 5,
		});
		// Blank season/episode inputs keep the dialog's fallback of 1.
		expect(buildProviderReassignBody("tv_show", "tmdb", "123", "", "")).toEqual({
			providerId: "tmdb",
			externalId: "123",
			seasonNumber: 1,
			episodeNumber: 1,
		});
	});

	test("library apply sends the local target and only a selected TV episode", () => {
		expect(buildLibraryReassignBody("movie", "meta-1", "ep-1")).toEqual({ targetMetadataId: "meta-1" });
		expect(buildLibraryReassignBody("tv_show", "meta-1", "ep-1")).toEqual({ targetMetadataId: "meta-1", episodeId: "ep-1" });
		expect(buildLibraryReassignBody("tv_show", "meta-1", null)).toEqual({ targetMetadataId: "meta-1" });
	});

	test("the panel seeds its search from the file name", () => {
		expect(parseFileNameInitial("Movie.Name.2024.mkv")).toEqual({ title: "Movie Name", year: 2024 });
	});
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
