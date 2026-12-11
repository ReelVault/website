import { describe, expect, it } from "bun:test";
import { emptyPagination } from "@/client/utils/query-helpers";

describe("query helpers", () => {
	it("emptyPagination keeps the requested limit", () => {
		expect(emptyPagination(50)).toEqual({ total: 0, page: 1, limit: 50, totalPages: 0 });
	});
});
