import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import { reelvault } from "@/client/client";
import { buildLibraryReassignBody, buildProviderReassignBody } from "@/client/reassign-payloads";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { parseFileNameInitial } from "@/components/media-files/reassign-utils";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The media-file assignment flow is one panel shared by the dialog and the page.
 * Both must send the same provider/library payloads, and the suspect card must
 * navigate to the page instead of opening the dialog.
 */

ensureDom();
overwriteGetLocale(() => "en");

const SRC = join(import.meta.dir, "..", "..", "src");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");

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
	test("both source tabs render on the page and the page has no dialog scroll cap", async () => {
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
		expect(document.querySelector(".max-h-\\[50vh\\]")).toBeNull();
		expect(document.querySelector(".max-h-\\[38vh\\]")).toBeNull();
	});
});

describe("reassign page wiring", () => {
	test("the route registers the page under the media file", () => {
		expect(read("routes/admin/media/$id_.reassign.tsx")).toContain('createFileRoute("/admin/media/$id_/reassign")');
		const page = read("pages/admin/media/$id/reassign-page.tsx");
		expect(page).toContain('useParams({ from: "/admin/media/$id_/reassign" })');
		expect(page).toContain('variant="page"');
		expect(page).toContain('navigate({ to: "/admin/media/$id"');
	});

	test("the suspect card links to the page instead of opening the dialog", () => {
		const card = read("pages/admin/media/components/suspect-media-card.tsx");
		expect(card).toContain('to="/admin/media/$id/reassign"');
		expect(card).not.toContain("LazyReassignMediaFileDialog");
		expect(read("pages/admin/media/components/media-audit-view.tsx")).toContain("<SuspectMediaCard key={item.mediaFileId} item={item} />");
	});

	test("the dialog and the page render the same panel with their own variant", () => {
		expect(read("components/reassign-media-file-dialog.tsx")).toContain('variant="dialog"');
		expect(read("components/media-files/reassign-media-file-panel.tsx")).toContain('variant: "dialog" | "page"');
		expect(read("components/media-files/reassign-tmdb-tab.tsx")).toContain('variant === "dialog" ? "max-h-[50vh]');
		expect(read("components/media-files/reassign-local-tab.tsx")).toContain('variant === "dialog" ? "max-h-[38vh]');
	});
});
