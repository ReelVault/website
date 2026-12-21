import { afterEach, describe, expect, test } from "bun:test";

import { cleanup, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { RatingFilterControl } = await import("@/pages/web/_libraries/components/library-filter-controls");

const noChange = () => undefined;

afterEach(() => cleanup());

registerDomSuite();

describe("rating filter display", () => {
	test("describes the stored like bucket", () => {
		const view = render(<RatingFilterControl value="liked" onChange={noChange} counts={{ liked: 4 }} />);

		expect(view.getByRole("button", { name: "Liked 4" })).not.toBeNull();
	});
});
