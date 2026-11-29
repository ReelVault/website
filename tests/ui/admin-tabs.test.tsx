import { afterAll, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render } from "@testing-library/react";
import { Badge } from "@/components/ui/badge";
import { AdminTabs } from "@/pages/admin/admin-ui";
import { ensureDom, unregisterDom } from "./register-dom";

ensureDom();

const ALL_FILES = /All files/;

describe("AdminTabs", () => {
	test("renders one compact tab bar with counts and switches by click", () => {
		const onChange = mock();
		const view = render(
			<AdminTabs
				ariaLabel="Media views"
				value="all"
				onValueChange={onChange}
				items={[
					{ value: "all", label: "All files", badge: <Badge size="compact">66</Badge> },
					{ value: "audit", label: "Assignment check" },
				]}
			/>,
		);

		const tablist = view.getByRole("tablist", { name: "Media views" });
		expect(tablist).toBeTruthy();
		expect(view.getByRole("tab", { name: ALL_FILES }).getAttribute("aria-selected")).toBe("true");
		expect(view.getByRole("tab", { name: "Assignment check" }).getAttribute("aria-selected")).toBe("false");
		fireEvent.click(view.getByRole("tab", { name: "Assignment check" }));
		expect(onChange).toHaveBeenCalledWith("audit");
	});

	test("horizontal admin tab bars use the same primitive", () => {
		const files = [
			"worker/components/worker-tabs-section.tsx",
			"media/components/media-view-mode-toggle.tsx",
			"metadata/$id/_components/metadata-people-section.tsx",
			"settings/components/remote-access-card.tsx",
			"plugins/$pluginId/page.tsx",
		];
		for (const file of files) {
			const source = readFileSync(join(import.meta.dir, "../../src/pages/admin", file), "utf8");
			expect(source).toContain("<AdminTabs");
			expect(source).not.toContain("TabsList");
			expect(source).not.toContain("ToggleGroup");
		}
	});
});

afterAll(() => unregisterDom());
