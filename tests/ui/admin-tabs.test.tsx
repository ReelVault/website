import { afterAll, describe, expect, test } from "bun:test";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { AdminTabs } from "@/pages/admin/admin-ui";
import { ensureDom, unregisterDom } from "./register-dom";

ensureDom();

const ALL_FILES = /All files/;

function Harness() {
	const [value, setValue] = useState("all");

	return (
		<AdminTabs
			ariaLabel="Media views"
			value={value}
			onValueChange={setValue}
			items={[
				{ value: "all", label: "All files", badge: <Badge size="compact">66</Badge> },
				{ value: "audit", label: "Assignment check" },
				{ value: "blocked", label: "Blocked", disabled: true },
			]}
		/>
	);
}

describe("AdminTabs", () => {
	test("clicking a tab makes it the selected one", async () => {
		const view = render(<Harness />);
		const all = view.getByRole("tab", { name: ALL_FILES });
		const audit = view.getByRole("tab", { name: "Assignment check" });

		expect(view.getByRole("tablist", { name: "Media views" })).toBeTruthy();
		expect(all.getAttribute("aria-selected")).toBe("true");
		expect(audit.getAttribute("aria-selected")).toBe("false");

		fireEvent.click(audit);
		await waitFor(() => expect(audit.getAttribute("aria-selected")).toBe("true"));
		expect(all.getAttribute("aria-selected")).toBe("false");
	});

	test("a disabled tab cannot be activated", async () => {
		const view = render(<Harness />);
		const all = view.getByRole("tab", { name: ALL_FILES });

		fireEvent.click(view.getByRole("tab", { name: "Blocked" }));
		await waitFor(() => expect(all.getAttribute("aria-selected")).toBe("true"));
		expect(view.getByRole("tab", { name: "Blocked" }).getAttribute("aria-selected")).toBe("false");
	});
});

afterAll(() => unregisterDom());
