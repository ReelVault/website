import { describe, expect, it } from "bun:test";

import { isPublicNoSessionPath } from "@/utils/public-paths";

/**
 * Paths reachable only signed out must skip the session probes in the shell
 * (current user, plugin UI manifest): on them a probe can only 401.
 * Session-required auth screens and signed-in screens keep probing — their
 * pages need the user.
 */
describe("isPublicNoSessionPath", () => {
	it("covers every signed-out-only entry screen", () => {
		expect(isPublicNoSessionPath("/setup")).toBe(true);
		expect(isPublicNoSessionPath("/auth/login")).toBe(true);
		expect(isPublicNoSessionPath("/auth/register")).toBe(true);
	});

	it("keeps session-required and signed-in screens probing", () => {
		expect(isPublicNoSessionPath("/quick-connect")).toBe(false);
		expect(isPublicNoSessionPath("/auth/profiles")).toBe(false);
		expect(isPublicNoSessionPath("/auth/create-profile")).toBe(false);
		expect(isPublicNoSessionPath("/dashboard")).toBe(false);
		expect(isPublicNoSessionPath("/player/movie-1")).toBe(false);
		expect(isPublicNoSessionPath("/")).toBe(false);
	});
});
