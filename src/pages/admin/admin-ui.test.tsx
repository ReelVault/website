import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Shared admin chrome and the panels that replaced read-only dialogs: a back link
 * is a real link with an accessible name, information opens inline, and detail
 * pages rely on the shared back link instead of a hand-built one.
 */

await mockRouter();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { AdminBackLink, AdminDangerZone, AdminEditorPage, AdminFormSection, AdminInfoPanel, AdminStickyActions, AdminTabs } =
	await import("@/pages/admin/admin-ui");

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("shared admin back links", () => {
	test("the back link is an accessible link to the given list route", () => {
		const view = render(<AdminBackLink to="/admin/libraries" label="Back to libraries" />);
		const link = view.getByRole("link", { name: "Back to libraries" });

		expect(link.getAttribute("href")).toBe("/admin/libraries");
		expect(link.textContent).toContain("Back to libraries");
	});

	test("the editor shell places the shared back link above the header and body", () => {
		const view = render(
			<AdminEditorPage backTo="/admin/collections" backLabel="Back to collections" title="Edit">
				<span>Form fields</span>
			</AdminEditorPage>,
		);

		expect(view.getByRole("link", { name: "Back to collections" })).toBeTruthy();
		expect(view.getByRole("heading", { name: "Edit" })).toBeTruthy();
		expect(view.getByText("Form fields")).toBeTruthy();
	});
});

describe("inline information", () => {
	test("an info panel starts closed and reveals its content on demand", () => {
		const view = render(
			<AdminInfoPanel title="Telemetry" description="Read-only session facts">
				<span>Source details</span>
			</AdminInfoPanel>,
		);
		const details = view.container.querySelector("details");
		expect(details?.open).toBe(false);

		fireEvent.click(view.getByText("Telemetry"));
		expect(view.container.querySelector("details")?.open).toBe(true);
		expect(view.getByText("Source details")).toBeTruthy();
	});

	test("an info panel can start open without hiding its accessible title", () => {
		const view = render(
			<AdminInfoPanel title="Preview" defaultOpen>
				<span>Preview body</span>
			</AdminInfoPanel>,
		);

		expect(view.container.querySelector("details")?.open).toBe(true);
		expect(view.getByText("Preview")).toBeTruthy();
		expect(view.getByText("Preview body")).toBeTruthy();
	});
});

function Icon() {
	return <span data-testid="section-icon" />;
}

describe("admin-form-primitives", () => {
	describe("admin form layout primitives", () => {
		test("a form section renders its title, help text, badge, icon and actions", () => {
			const view = render(
				<AdminFormSection
					title="Identity"
					description="Name this library"
					icon={Icon}
					badge={<span data-testid="badge" />}
					actions={<button type="button">Sort</button>}
				>
					<input aria-label="Name" />
				</AdminFormSection>,
			);

			expect(view.getByText("Identity")).toBeTruthy();
			expect(view.getByText("Name this library")).toBeTruthy();
			expect(view.getByTestId("badge")).toBeTruthy();
			expect(view.getByTestId("section-icon")).toBeTruthy();
			expect(view.getByRole("button", { name: "Sort" })).toBeTruthy();
			expect(view.getByLabelText("Name")).toBeTruthy();
		});

		test("a form section keeps its content in a card body", () => {
			const view = render(
				<AdminFormSection title="Paths" contentClassName="custom-content">
					<input aria-label="Path" />
				</AdminFormSection>,
			);

			const content = view.container.querySelector("[data-slot=card-content]");
			expect(content?.className).toContain("custom-content");
			expect(view.container.querySelector("[data-slot=card]")).toBeTruthy();
		});

		test("the sticky action bar keeps children and the bottom-sticky classes", () => {
			const view = render(
				<AdminStickyActions>
					<button type="button">Cancel</button>
					<button type="submit">Save</button>
				</AdminStickyActions>,
			);

			const bar = view.getByRole("button", { name: "Save" }).parentElement;
			expect(bar?.className).toContain("sticky bottom-0");
			expect(view.getByRole("button", { name: "Cancel" })).toBeTruthy();
		});

		test("the danger zone renders its explanation and optional action", () => {
			const view = render(
				<AdminDangerZone title="Danger zone" description="Deleting cannot be undone">
					<button type="button">Delete</button>
				</AdminDangerZone>,
			);

			expect(view.getByRole("heading", { name: "Danger zone" })).toBeTruthy();
			expect(view.getByText("Deleting cannot be undone")).toBeTruthy();
			expect(view.getByRole("button", { name: "Delete" })).toBeTruthy();
		});

		test("a danger zone without an action renders only the warning", () => {
			const view = render(<AdminDangerZone title="Danger zone" description="No action available" />);

			expect(view.queryByRole("button")).toBeNull();
		});
	});
});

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

describe("admin-tabs", () => {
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
});
