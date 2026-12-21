import { describe, expect, test } from "bun:test";

import { validateAvatarFile } from "@/pages/user/components/avatar-utils";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

describe("avatar upload validation", () => {
	test("accepts raster image types the server can re-encode", () => {
		for (const type of ["image/jpeg", "image/png", "image/webp"]) {
			expect(validateAvatarFile(new File([new Uint8Array(8)], "avatar", { type })).isValid).toBe(true);
		}
	});

	test("rejects SVG because the server only stores raster avatars", () => {
		const result = validateAvatarFile(new File(["<svg/>"], "avatar.svg", { type: "image/svg+xml" }));

		expect(result.isValid).toBe(false);
	});
});
