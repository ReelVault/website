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
	test("describes the stored like bucket on the chosen scale", () => {
		const view = render(<RatingFilterControl value="liked" onChange={noChange} scale="five" counts={{ liked: 4 }} />);

		expect(view.getByRole("button", { name: "Liked (2+/5) 4" })).not.toBeNull();
		expect(view.queryByRole("button", { name: "Liked" })).toBeNull();
	});
});
