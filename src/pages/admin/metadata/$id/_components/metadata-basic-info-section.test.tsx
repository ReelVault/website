import { afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { MetadataBasicInfoSection } = await import("@/pages/admin/metadata/$id/_components/metadata-basic-info-section");

afterEach(cleanup);
registerDomSuite();

const basic = {
	title: "",
	sortTitle: "",
	numberingMode: "",
	originalTitle: "",
	tagline: "",
	status: "",
	releaseDate: "",
	budget: "-1",
	revenue: "",
};

describe("metadata basic info inline validation", () => {
	test("marks invalid fields and renders their error messages", () => {
		const view = render(
			<MetadataBasicInfoSection
				basic={basic}
				lockedFields={[]}
				errors={{
					title: "Enter a title.",
					releaseDate: "Enter a release date.",
					budget: "Budget and revenue must be zero or greater.",
				}}
				onChange={() => undefined}
				onToggleLock={() => undefined}
			/>,
		);

		const title = view.getByLabelText("Title *") as HTMLInputElement;
		expect(title.getAttribute("aria-invalid")).toBe("true");
		expect(title.getAttribute("aria-describedby")).toBe("metadata-title-error");
		expect(view.getByText("Enter a title.")).toBeTruthy();

		const releaseDate = view.getByLabelText("Release date *") as HTMLInputElement;
		expect(releaseDate.getAttribute("aria-invalid")).toBe("true");
		expect(view.getByText("Enter a release date.")).toBeTruthy();

		const budget = view.getByLabelText("Production budget (USD)") as HTMLInputElement;
		expect(budget.getAttribute("aria-invalid")).toBe("true");
		expect(view.getByText("Budget and revenue must be zero or greater.")).toBeTruthy();
	});
});
