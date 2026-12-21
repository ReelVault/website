import { describe, expect, it } from "bun:test";

import { type FileCoverage, lineCoverage, mergeCoverage, parseLcov, productionFiles } from "./coverage-check";

function lcov(file: string, lines: Record<number, number>): string {
	const records = Object.entries(lines).map(([number, hits]) => `DA:${number},${hits}`);
	return ["TN:", `SF:${file}`, ...records, "end_of_record"].join("\n");
}

function coverage(file: string, lines: Record<number, number>): FileCoverage {
	return { file, lines: new Map(Object.entries(lines).map(([number, hits]) => [Number(number), hits])) };
}

describe("parseLcov", () => {
	it("reads every line hit count of a record", () => {
		expect(parseLcov(lcov("src/pages/home.tsx", { 2: 1, 9: 0 }))).toEqual([coverage("src/pages/home.tsx", { 2: 1, 9: 0 })]);
	});

	it("ignores data lines that are not inside a record", () => {
		expect(parseLcov(`DA:1,5\n${lcov("src/a.ts", { 3: 2 })}`)).toEqual([coverage("src/a.ts", { 3: 2 })]);
	});

	it("ignores a data line without a numeric line number", () => {
		expect(parseLcov("SF:src/a.ts\nDA:x,1\nend_of_record")).toEqual([coverage("src/a.ts", {})]);
	});
});

describe("mergeCoverage", () => {
	it("keeps the highest hit count when shards cover the same line", () => {
		expect(mergeCoverage([coverage("src/a.ts", { 1: 0, 2: 1 }), coverage("src/a.ts", { 1: 3 })])).toEqual([
			coverage("src/a.ts", { 1: 3, 2: 1 }),
		]);
	});

	it("unions the files of separate shards", () => {
		expect(mergeCoverage([coverage("src/a.ts", { 1: 1 }), coverage("src/b.ts", { 4: 2 })]).map((entry) => entry.file)).toEqual([
			"src/a.ts",
			"src/b.ts",
		]);
	});
});

describe("productionFiles", () => {
	it("keeps app sources and drops generated code, test support and tests", () => {
		const files = [
			coverage("src/pages/home.tsx", { 1: 1 }),
			coverage("src/paraglide/messages.ts", { 1: 1 }),
			coverage("src/routeTree.gen.ts", { 1: 1 }),
			coverage("src/test-utils/render.tsx", { 1: 1 }),
			coverage("src/pages/home.test.tsx", { 1: 1 }),
			coverage("e2e/smoke.spec.ts", { 1: 1 }),
		];

		expect(productionFiles(files).map((entry) => entry.file)).toEqual(["src/pages/home.tsx"]);
	});
});

describe("lineCoverage", () => {
	it("counts a line as covered only when it was hit", () => {
		expect(lineCoverage([coverage("src/a.ts", { 1: 1, 2: 0 }), coverage("src/b.ts", { 7: 2, 8: 0 })])).toEqual({
			percentage: 50,
			covered: 2,
			lines: 4,
		});
	});

	it("treats no measured lines as fully covered", () => {
		expect(lineCoverage([])).toEqual({ percentage: 100, covered: 0, lines: 0 });
	});
});
