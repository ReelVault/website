import { describe, expect, it } from "bun:test";
import { formatQuickConnectCode, isCompleteQuickConnectCode } from "@reelvault/sdk/common";
import { QUICK_CONNECT_INPUT_MAX_LENGTH } from "../src/utils/form-utils";

// The server issues 8-character codes from ABCDEFGHJKLMNPQRSTUVWXYZ23456789: no 0, 1, I or O
// (reelvault/src/services/auth/quick-connect.service.ts: CODE_LENGTH = 8). The website formats and checks them with the SDK.

describe("Quick Connect code input", () => {
	it("formats a typed code as XXXX-XXXX", () => {
		expect(formatQuickConnectCode("ab2c9fgh")).toBe("AB2C-9FGH");
	});

	it("caps a typed code at eight characters", () => {
		expect(formatQuickConnectCode("ab2c9fghx")).toBe("AB2C-9FGH");
	});

	it("keeps an already formatted code unchanged", () => {
		expect(formatQuickConnectCode("AB2C-9FGH")).toBe("AB2C-9FGH");
	});

	it("shows no dash until the fifth character is typed", () => {
		expect(formatQuickConnectCode("ab2c")).toBe("AB2C");
		expect(formatQuickConnectCode("ab2c9")).toBe("AB2C-9");
	});

	it("accepts a formatted eight-character code as complete", () => {
		expect(isCompleteQuickConnectCode("AB2C-9FGH")).toBe(true);
	});

	it("rejects a code with a missing character", () => {
		expect(isCompleteQuickConnectCode("AB2C-9FG")).toBe(false);
	});

	it("rejects the six-character shape the formatter used to accept", () => {
		expect(isCompleteQuickConnectCode("AB2-C9F")).toBe(false);
	});

	it.each(["AB1C-2D9Z", "AB0C-2D9Z", "ABIC-2D9Z", "ABOC-2D9Z"])("rejects %s, which holds a character the server never issues", (code) => {
		expect(isCompleteQuickConnectCode(code)).toBe(false);
	});

	it("drops the characters the server never issues while typing", () => {
		expect(formatQuickConnectCode("ab0c1i2o")).toBe("ABC2");
	});

	it("allows the eight characters plus one dash", () => {
		expect(QUICK_CONNECT_INPUT_MAX_LENGTH).toBe(9);
	});
});
