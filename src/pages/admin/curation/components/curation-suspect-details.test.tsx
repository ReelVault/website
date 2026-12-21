import { afterEach, describe, expect, mock, test } from "bun:test";

import type { CurationSuspect } from "@reelvault/sdk/client";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A mismatch code the catalog does not know yet falls back to translated text, never the raw code. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

function StubLink({ children }: { children?: ReactNode }) {
	return <a href="#test">{children}</a>;
}

await mock.module("@tanstack/react-router", () => ({
	Link: StubLink,
}));

const { CurationSuspectDetails } = await import("@/pages/admin/curation/components/curation-suspect-details");

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

const suspect = {
	currentMetadata: {
		id: "meta-1",
		title: "Assigned title",
		originalTitle: null,
		releaseDate: "2020-01-01",
		matchScore: 90,
		seasonNumber: null,
		episodeNumber: null,
	},
	recognized: { title: "Recognized title", year: 2021, season: null, episode: null },
	reasons: [{ code: "brand_new_mismatch", severity: "high" }],
	similarityScore: 0.4,
} as unknown as CurationSuspect;

describe("curation suspect details", () => {
	test("an unknown mismatch code shows the translated fallback instead of the raw code", () => {
		const view = render(<CurationSuspectDetails suspect={suspect} mediaFileId={null} />);

		expect(view.getByText("• Unknown reason")).toBeTruthy();
		expect(view.queryByText("• brand_new_mismatch")).toBeNull();
	});
});
