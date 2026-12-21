import { describe, expect, test } from "bun:test";

import { buildLibraryReassignBody, buildProviderReassignBody } from "@/client/reassign-payloads";
import { parseFileNameInitial } from "@/components/media-files/reassign-utils";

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
