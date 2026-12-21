import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The current breadcrumb is plain text marked as the current page, not a fake disabled link. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } = await import("@/components/ui/breadcrumb");

afterEach(cleanup);
afterAll(unregisterDom);

describe("breadcrumb current page", () => {
	test("renders the current page as a span with aria-current", () => {
		const view = render(
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbPage>Current page</BreadcrumbPage>
					</BreadcrumbItem>
				</BreadcrumbList>
			</Breadcrumb>,
		);

		const current = view.getByText("Current page");
		expect(current.tagName).toBe("SPAN");
		expect(current.getAttribute("aria-current")).toBe("page");
		expect(current.getAttribute("role")).toBeNull();
		expect(view.queryByRole("link")).toBeNull();
	});
});
