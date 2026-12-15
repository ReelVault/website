import { describe, expect, it } from "bun:test";
import { isPublicNoSessionPath } from "@/utils/public-paths";

/**
 * Paths reachable signed out must skip the session probes in the shell
 * (current user, plugin UI manifest): on them a probe can only 401.
 * Session-required auth screens keep probing — their pages need the user.
 */
describe("isPublicNoSessionPath", () => {
	it("covers every route reachable without a session", () => {
		expect(isPublicNoSessionPath("/setup")).toBe(true);
		expect(isPublicNoSessionPath("/auth/login")).toBe(true);
		expect(isPublicNoSessionPath("/auth/register")).toBe(true);
		expect(isPublicNoSessionPath("/quick-connect")).toBe(true);
	});

	it("keeps session-required routes probing", () => {
		expect(isPublicNoSessionPath("/auth/profiles")).toBe(false);
		expect(isPublicNoSessionPath("/auth/create-profile")).toBe(false);
		expect(isPublicNoSessionPath("/dashboard")).toBe(false);
		expect(isPublicNoSessionPath("/player/movie-1")).toBe(false);
		expect(isPublicNoSessionPath("/")).toBe(false);
	});
});
