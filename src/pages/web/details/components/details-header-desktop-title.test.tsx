import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import type { DetailsViewPreferences } from "@/utils/details-view-preferences";
import { DEFAULT_DETAILS_VIEW_PREFERENCES } from "@/utils/details-view-preferences";

/** Meta chips are rendered in the profile's configured order, not a fixed one. */

ensureDom();
overwriteGetLocale(() => "en");

let preferences: DetailsViewPreferences = DEFAULT_DETAILS_VIEW_PREFERENCES;

function TestLink({ children }: { children: ReactNode }) {
	return <span>{children}</span>;
}

function TestBadge({ children, className }: { children: ReactNode; className?: string }) {
	return <span className={className}>{children}</span>;
}

function TestVersionsBadge() {
	return <span>versions</span>;
}

await mock.module("@/client/hooks/use-details-view-preferences", () => ({
	useDetailsViewPreferences: () => preferences,
}));

await mock.module("@tanstack/react-router", () => ({
	Link: TestLink,
}));

await mock.module("@/components/ui/badge", () => ({
	Badge: TestBadge,
}));

await mock.module("@/pages/web/details/components/details-multiple-files-badge", () => ({
	DetailsMultipleFilesBadge: TestVersionsBadge,
}));

const { cleanup, render } = await import("@testing-library/react");
const { DetailsHeaderDesktopTitle } = await import("@/pages/web/details/components/details-header-desktop-title");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("details header meta chip order", () => {
	const genres = [
		{ id: "g1", name: "Drama" },
		{ id: "g2", name: "Comedy" },
	];

	test("keeps the default order", () => {
		preferences = DEFAULT_DETAILS_VIEW_PREFERENCES;

		const { container } = render(<DetailsHeaderDesktopTitle title="A Title" year="2024" genres={genres} metadataId="m1" />);
		const text = container.textContent;

		expect(text.indexOf("2024")).toBeLessThan(text.indexOf("Drama"));
		expect(text.indexOf("Comedy")).toBeLessThan(text.indexOf("versions"));
	});

	test("renders the reordered chips in the stored order", () => {
		preferences = { hiddenSections: [], metaOrder: ["versions", "genres", "year"] };

		const { container } = render(<DetailsHeaderDesktopTitle title="A Title" year="2024" genres={genres} metadataId="m1" />);
		const text = container.textContent;

		expect(text.indexOf("versions")).toBeLessThan(text.indexOf("Drama"));
		expect(text.indexOf("Comedy")).toBeLessThan(text.indexOf("2024"));
	});
});
