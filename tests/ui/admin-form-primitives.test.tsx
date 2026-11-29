import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { AdminDangerZone, AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The form primitives are shared by the library create/edit screens: one card shape,
 * one sticky action bar and one destructive section, all built on the existing UI kit. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(cleanup);
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	unregisterDom();
});

function Icon() {
	return <span data-testid="section-icon" />;
}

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
