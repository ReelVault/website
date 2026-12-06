import { beforeEach, describe, expect, test } from "bun:test";
import { filterLibraryIconOptions, iconUpdate, isUploadedIcon, lucideIconOf } from "@/components/library-icon-catalog";
import { libraryIconFileError } from "@/pages/admin/libraries/components/library-icon-file";
import { overwriteGetLocale } from "@/paraglide/runtime";

describe("library icon catalog", () => {
	beforeEach(() => {
		overwriteGetLocale(() => "en");
	});

	test("an empty query returns every option", () => {
		expect(filterLibraryIconOptions("  ").length).toBeGreaterThan(100);
	});

	test("every word of the query must match", () => {
		expect(filterLibraryIconOptions("board games").map((option) => option.name)).toEqual(["puzzle", "dices"]);
		expect(filterLibraryIconOptions("games arcade").map((option) => option.name)).toEqual(["joystick"]);
	});

	test("keywords follow the UI language; the Polish keywords are searched in Polish", () => {
		overwriteGetLocale(() => "pl");

		expect(filterLibraryIconOptions("gry planszowe").map((option) => option.name)).toEqual(["puzzle", "dices"]);
		// Diacritics are ignored: "kreskowki" finds "kreskówki".
		expect(filterLibraryIconOptions("kreskowki").map((option) => option.name)).toEqual(["baby"]);
		expect(filterLibraryIconOptions("kino").map((option) => option.name)).toContain("popcorn");
	});

	test("a stored lucide value resolves only for names in the list", () => {
		expect(lucideIconOf("lucide:film")).toBeDefined();
		expect(lucideIconOf("lucide:not-a-real-icon")).toBeUndefined();
		expect(lucideIconOf("upload:2026-03-01T10:00:00.000Z")).toBeUndefined();
		expect(lucideIconOf(null)).toBeUndefined();
	});

	test("uploads and the default are told apart from built-in icons", () => {
		expect(isUploadedIcon("upload:2026-03-01T10:00:00.000Z")).toBe(true);
		expect(isUploadedIcon("lucide:film")).toBe(false);
		expect(isUploadedIcon(null)).toBe(false);
	});

	test("an update carries the icon only when it changed and is not an upload", () => {
		expect(iconUpdate("lucide:film", null)).toEqual({ icon: "lucide:film" });
		expect(iconUpdate(null, "lucide:film")).toEqual({ icon: null });
		expect(iconUpdate("lucide:film", "lucide:film")).toBeUndefined();
		expect(iconUpdate("upload:2026-03-01T10:00:00.000Z", null)).toBeUndefined();
	});
});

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
