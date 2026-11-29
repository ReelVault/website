import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * Shared admin chrome and the panels that replaced read-only dialogs: a back link
 * is a real link with an accessible name, information opens inline, and detail
 * pages rely on the shared back link instead of a hand-built one.
 */

const ROOT = join(import.meta.dir, "..", "..", "src");
const source = (path: string) => readFileSync(join(ROOT, path), "utf8");

function MockLink({ to, children }: { to: string; children: ReactNode }) {
	return <a href={to}>{children}</a>;
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router, Link: MockLink }));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { AdminBackLink, AdminEditorPage, AdminInfoPanel } = await import("@/pages/admin/admin-ui");
const { LibraryHealthPanel } = await import("@/pages/admin/libraries/components/library-health-panel");

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function Icon() {
	return <span data-testid="icon" />;
}

describe("shared admin back links", () => {
	test("the back link is an accessible link to the given list route", () => {
		const view = render(<AdminBackLink to="/admin/libraries" label="Back to libraries" />);
		const link = view.getByRole("link", { name: "Back to libraries" });

		expect(link.getAttribute("href")).toBe("/admin/libraries");
		expect(link.textContent).toContain("Back to libraries");
	});

	test("every admin list route is a valid back-link target", () => {
		const routes = source("pages/admin/admin-ui.tsx");
		for (const route of [
			"/admin/libraries",
			"/admin/collections",
			"/admin/media",
			"/admin/metadata",
			"/admin/users",
			"/admin/plugins",
			"/admin/worker",
			"/admin/settings",
			"/admin/database",
			"/admin/audit",
		]) {
			expect(routes).toContain(`"${route}"`);
		}
	});

	test("the editor shell places the shared back link above the header and body", () => {
		const view = render(
			<AdminEditorPage
				backTo="/admin/collections"
				backLabel="Back to collections"
				icon={Icon}
				eyebrow="Catalog"
				title="Edit"
				description="Edit one collection"
			>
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

	test("library health renders inline with a labelled validate action and a close action", () => {
		const onValidate = mock();
		const onClose = mock();
		const view = render(
			<LibraryHealthPanel
				libraryName="Movies"
				health={{
					libraryId: "lib-1",
					lastScanAt: "2026-11-29T00:00:00.000Z",
					paths: [{ pathId: "path-1", path: "/media/movies", exists: true, isDirectory: true, watchStatus: "watching" }],
				}}
				isValidating={false}
				onValidate={onValidate}
				onClose={onClose}
			/>,
		);

		expect(view.getByText("Path health: Movies")).toBeTruthy();
		expect(view.getByText("/media/movies")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Validate paths" }));
		fireEvent.click(view.getByRole("button", { name: "Close" }));
		expect(onValidate).toHaveBeenCalledTimes(1);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(view.queryByRole("dialog")).toBeNull();
	});
});

describe("remaining admin dialogs", () => {
	test("read-only library, live-session and worker-operation views no longer render dialogs", () => {
		const converted = [
			"pages/admin/libraries/components/library-health-panel.tsx",
			"pages/admin/libraries/components/ignored-assets-panel.tsx",
			"pages/admin/libraries/components/library-errors-check-panel.tsx",
			"pages/admin/_components/live-activity/live-stream-details-panel.tsx",
			"pages/admin/worker/components/worker-operation-panel.tsx",
		];
		for (const file of converted) {
			expect(source(file)).not.toContain('from "@/components/ui/dialog"');
		}
	});

	test("only the final restore confirmation keeps a dialog on the database page", () => {
		const file = "pages/admin/database/components/restore-preview-dialog.tsx";
		expect(source(file)).toContain('from "@/components/ui/dialog"');
		expect(source(file)).toContain("<ConfirmAction");
		expect(source(file)).toContain("AdminFormSection");
	});
});
