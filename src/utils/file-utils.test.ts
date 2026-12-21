import { describe, expect, it } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { formatFileSize, parentFolderPath } from "@/utils/file-utils";

// The assertions below expect English formatting; without this pin the
// preferred-language strategy picks the shell locale (pl-PL → "1,5 KB").
overwriteGetLocale(() => "en");

describe("formatFileSize", () => {
	it("returns 0 Bytes for zero", () => {
		expect(formatFileSize(0)).toBe("0 Bytes");
	});

	it("formats kilobytes with locale decimals", () => {
		expect(formatFileSize(1536)).toBe("1.5 KB");
	});
});

describe("locale-aware formatters", () => {
	it("parent folder paths split POSIX and Windows paths", () => {
		expect(parentFolderPath("/media/movies/Anthology/movie.mkv")).toBe("/media/movies/Anthology");
		expect(parentFolderPath("D:\\Media\\Anthology\\movie.mkv")).toBe("D:/Media/Anthology");
		expect(parentFolderPath("movie.mkv")).toBe("");
	});
});
