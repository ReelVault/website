import { describe, expect, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { resourceErrorKind } from "./resource-error-kind";

function statusError(status: number, code?: string): ReelVaultError {
	return new ReelVaultError(status, "error", { code }, "/v1/resource");
}

describe("resource error classification", () => {
	test("recognises a missing resource by status or code", () => {
		expect(resourceErrorKind(statusError(404))).toBe("not-found");
		expect(resourceErrorKind(statusError(400, "not_found"))).toBe("not-found");
	});

	test("recognises a denied resource", () => {
		expect(resourceErrorKind(statusError(403))).toBe("denied");
		expect(resourceErrorKind(statusError(400, "permission.denied"))).toBe("denied");
	});

	test("keeps network and server failures as other", () => {
		expect(resourceErrorKind(statusError(500))).toBe("other");
		expect(resourceErrorKind(new Error("offline"))).toBe("other");
	});
});
