import { describe, expect, it } from "bun:test";

import { needsAssBurnInConfirmation } from "@/pages/player/utils/player.types";

describe("ASS burn-in confirmation decision", () => {
	it("asks for raw ASS and SSA tracks detected from the DTO format", () => {
		expect(needsAssBurnInConfirmation({ format: "ass", type: "external" })).toBe(true);
		expect(needsAssBurnInConfirmation({ format: "SSA", type: "external" })).toBe(true);
		expect(needsAssBurnInConfirmation({ format: ".ass", type: "external" })).toBe(true);
	});

	it("skips embedded tracks because the server extracts them as WebVTT", () => {
		expect(needsAssBurnInConfirmation({ format: "ass", type: "embedded" })).toBe(false);
		expect(needsAssBurnInConfirmation({ format: "ssa", type: "embedded" })).toBe(false);
	});

	it("does not ask for text formats the browser renderer can display", () => {
		expect(needsAssBurnInConfirmation({ format: "vtt", type: "external" })).toBe(false);
		expect(needsAssBurnInConfirmation({ format: "srt", type: "external" })).toBe(false);
		expect(needsAssBurnInConfirmation({ format: "subrip", type: "external" })).toBe(false);
		expect(needsAssBurnInConfirmation({ format: undefined, type: "external" })).toBe(false);
	});
});
