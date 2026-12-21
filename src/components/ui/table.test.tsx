import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Column headers carry a scope by default; callers can still mark row headers explicitly. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");
const { Table, TableHead } = await import("@/components/ui/table");

afterEach(cleanup);
afterAll(unregisterDom);

describe("table header scope", () => {
	test("defaults to column scope and accepts a row scope override", () => {
		const view = render(
			<Table>
				<thead>
					<tr>
						<TableHead>Title</TableHead>
						<TableHead scope="row">Row label</TableHead>
					</tr>
				</thead>
			</Table>,
		);

		const [column, row] = view.container.querySelectorAll("th");
		expect(column?.getAttribute("scope")).toBe("col");
		expect(row?.getAttribute("scope")).toBe("row");
	});
});

describe("table caption", () => {
	test("renders an accessible caption when given and omits the element otherwise", () => {
		const withCaption = render(
			<Table caption="Users">
				<tbody />
			</Table>,
		);
		expect(withCaption.container.querySelector("caption")?.textContent).toBe("Users");
		expect(withCaption.container.querySelector("caption")?.className).toContain("sr-only");
		withCaption.unmount();

		const withoutCaption = render(
			<Table>
				<tbody />
			</Table>,
		);
		expect(withoutCaption.container.querySelector("caption")).toBeNull();
	});
});
