import { describe, expect, test } from "bun:test";

import { createPathField, sortPathFields } from "@/pages/admin/libraries/components/library-constants";
import { overwriteGetLocale } from "@/paraglide/runtime";

overwriteGetLocale(() => "en");

/** A–Z sorting of the editable library form reorders fields but keeps every value,
 * id and metadata storage mode attached to the path it belongs to. */

describe("library form path sorting", () => {
	test("orders paths alphabetically and keeps ids, values and storage modes together", () => {
		const zeta = createPathField("/media/zeta", "sidecar");
		const alpha = createPathField("/media/alpha", "database");
		const middle = createPathField("/media/middle");

		const sorted = sortPathFields([zeta, middle, alpha]);

		expect(sorted.map((path) => path.value)).toEqual(["/media/alpha", "/media/middle", "/media/zeta"]);
		expect(sorted.map((path) => path.id)).toEqual([alpha.id, middle.id, zeta.id]);
		expect(sorted.map((path) => path.metadataStorageMode)).toEqual(["database", undefined, "sidecar"]);
	});

	test("orders mixed-case paths with the same locale comparison as the library list", () => {
		const paths = [createPathField("/media/b"), createPathField("/media/A"), createPathField("/media/c")];

		expect(sortPathFields(paths).map((path) => path.value)).toEqual(["/media/A", "/media/b", "/media/c"]);
	});

	test("sorting is stable for equal paths and does not mutate the input", () => {
		const first = createPathField("/media/same", "database");
		const second = createPathField("/media/same", "sidecar");
		const paths = [first, second];

		const sorted = sortPathFields(paths);

		expect(sorted.map((path) => path.id)).toEqual([first.id, second.id]);
		expect(paths.map((path) => path.id)).toEqual([first.id, second.id]);
		expect(sorted).not.toBe(paths);
	});
});
