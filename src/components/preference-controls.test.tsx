import { afterEach, describe, expect, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { PreferenceLanguageList } from "./preference-controls";

/** The add-language select takes its accessible name from the field label, like its named move/remove buttons take theirs from the language. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

describe("preference language list", () => {
	test("the add-language select is named by the field label", () => {
		const view = render(
			<PreferenceLanguageList
				label="Languages"
				value=""
				onChange={() => undefined}
				options={[
					["en", "English"],
					["pl", "Polish"],
				]}
			/>,
		);

		expect(view.getByRole("combobox", { name: "Languages" })).toBeTruthy();
	});
});
