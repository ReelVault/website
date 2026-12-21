import { describe, expect, test } from "bun:test";

import { getProviderUrl } from "@/client/utils/provider-links";

describe("provider links", () => {
	test("encodes provider ids as one path segment so they cannot change the URL shape", () => {
		expect(getProviderUrl("TMDB", "12/34?x=1#y", "movie")).toBe("https://www.themoviedb.org/movie/12%2F34%3Fx%3D1%23y");
		expect(getProviderUrl("IMDb", "tt123/45?x", "tv_show")).toBe("https://www.imdb.com/title/tt123%2F45%3Fx");
		expect(getProviderUrl("TheTVDB", "series/1 2", "tv_show")).toBe("https://thetvdb.com/dereferrer/series/series%2F1%202");
	});

	test("keeps plain ids unchanged and returns no link for unknown providers or missing ids", () => {
		expect(getProviderUrl("TMDB", "550", "movie")).toBe("https://www.themoviedb.org/movie/550");
		expect(getProviderUrl("Trakt", "breaking bad", "tv_show")).toBe("https://trakt.tv/search/shows?query=breaking%20bad");
		expect(getProviderUrl("Unknown", "x", "movie")).toBeNull();
		expect(getProviderUrl("TMDB", "", "movie")).toBeNull();
	});
});
