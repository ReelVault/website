import { afterEach, describe, expect, test } from "bun:test";
import type { ComponentProps } from "react";
import { ResourceAlertsSection } from "@/pages/admin/resources/components/resource-alerts-section";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A server alert code the catalog does not know yet falls back to translated text, never the raw code. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

afterEach(cleanup);
registerDomSuite();

type Alerts = ComponentProps<typeof ResourceAlertsSection>["alerts"];

const unknownAlert: Alerts = [
	{
		type: "resource",
		code: "resource.brand_new_alert",
		severity: "warning",
		timestamp: "2026-11-01T10:00:00.000Z",
	},
];

describe("resource alerts section", () => {
	test("an unknown alert code shows the translated fallback instead of the raw code", () => {
		const view = render(<ResourceAlertsSection alerts={unknownAlert} />);

		expect(view.getByText("Unknown server alert")).toBeTruthy();
		expect(view.queryByText("resource.brand_new_alert")).toBeNull();
	});
});
