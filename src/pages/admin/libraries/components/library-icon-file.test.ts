import { describe, expect, test } from "bun:test";

import { libraryIconFileError } from "@/pages/admin/libraries/components/library-icon-file";

describe("library icon file validation", () => {
	test("accepts PNG, WebP, JPEG and SVG up to 256 KB", () => {
		for (const type of ["image/png", "image/webp", "image/jpeg", "image/svg+xml"]) {
			expect(libraryIconFileError({ type, size: 256 * 1024 })).toBeNull();
		}
	});

	test("rejects other types and files over 256 KB", () => {
		expect(libraryIconFileError({ type: "image/gif", size: 1024 })).toBe("type");
		expect(libraryIconFileError({ type: "image/png", size: 256 * 1024 + 1 })).toBe("size");
	});
});
