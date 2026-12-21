import { describe, expect, it } from "bun:test";

import { mergeTimings, timingsDrift, type TimingsFile } from "./test-timings";

function timings(files: Record<string, number>): TimingsFile {
	return { version: 1, files };
}

describe("mergeTimings", () => {
	it("unions the files each shard ran", () => {
		expect(mergeTimings([timings({ "a.test.ts": 10, "b.test.ts": 20 }), timings({ "c.test.tsx": 30 })])).toEqual({
			timings: { version: 1, files: { "a.test.ts": 10, "b.test.ts": 20, "c.test.tsx": 30 } },
			duplicates: [],
		});
	});

	it("names a file that two shards both timed", () => {
		expect(mergeTimings([timings({ "a.test.ts": 10 }), timings({ "a.test.ts": 20 })]).duplicates).toEqual(["a.test.ts"]);
	});

	it("drops generated files that bun discovers as tests", () => {
		expect(mergeTimings([timings({ "src/paraglide/messages/foo_test.js": 1, "a.test.ts": 10 })]).timings.files).toEqual({
			"a.test.ts": 10,
		});
	});
});

describe("timingsDrift", () => {
	it("reports a test file no shard ran", () => {
		expect(timingsDrift(timings({ "a.test.ts": 10 }), new Set(["a.test.ts", "b.test.tsx"]))).toEqual({
			missing: ["b.test.tsx"],
			extra: [],
		});
	});

	it("reports a timing for a file that no longer exists", () => {
		expect(timingsDrift(timings({ "gone.test.ts": 10 }), new Set())).toEqual({ missing: [], extra: ["gone.test.ts"] });
	});

	it("reports no drift when the shards ran exactly the test files", () => {
		expect(timingsDrift(timings({ "a.test.ts": 10 }), new Set(["a.test.ts"]))).toEqual({ missing: [], extra: [] });
	});
});
