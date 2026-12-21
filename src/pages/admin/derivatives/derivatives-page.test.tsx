import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite, unregisterDom } from "@/test-utils/register-dom";

/**
 * Deleting orphaned trickplay directories spends the preview: the server
 * echoes the deleted paths back, so the page must drop them instead of
 * showing (and offering to delete) directories that no longer exist.
 */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const cleanupCalls: unknown[] = [];
const migrateCalls: Array<{ to: string; dryRun?: boolean }> = [];
let summaryError: Error | null = null;
let summaryPresent = true;
const FILE_ROW = /file-1/;

function MockAdminPageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
	return (
		<div>
			<h1>{title}</h1>
			{actions}
		</div>
	);
}

function MockAdminSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section>
			<h2>{title}</h2>
			{children}
		</section>
	);
}

function MockAdminStatCard({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div>
			{label}: {value}
		</div>
	);
}

function MockConfirmAction({ trigger, title, onConfirm }: { trigger?: ReactNode; title: string; onConfirm: () => void }) {
	return (
		<>
			{trigger}
			<button type="button" onClick={onConfirm}>
				{title}
			</button>
		</>
	);
}

/** The Base UI select popup does not open under jsdom; the mock flips the value through the real onValueChange. */
function MockSelect({
	value,
	onValueChange,
	children,
}: {
	value: string;
	onValueChange: (value: string | null) => void;
	children: ReactNode;
}) {
	return (
		<div>
			{children}
			<button type="button" onClick={() => onValueChange(value === "sidecar" ? "global" : "sidecar")}>
				Switch destination
			</button>
		</div>
	);
}

function MockSelectTrigger({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function MockSelectValue() {
	return null;
}

function MockSelectContent({ children }: { children: ReactNode }) {
	return <div>{children}</div>;
}

function MockSelectGroup({ children }: { children: ReactNode }) {
	return <div>{children}</div>;
}

function MockSelectItem({ children }: { children: ReactNode }) {
	return <div>{children}</div>;
}

await mock.module("@/client/hooks/use-admin-derivatives", () => ({
	useDerivativesSummary: () => ({
		summary: summaryPresent
			? {
					trickplay: { generations: 1, global: 0, sidecar: 2, orphanDirectories: 2, orphanBytes: 10, withManifest: 3 },
				}
			: undefined,
		isLoading: false,
		isFetching: false,
		error: summaryError,
		refetch: () => Promise.resolve(),
	}),
	useMigrateTrickplayStorage: () => ({
		isPending: false,
		mutateAsync: (body: { to: string; dryRun?: boolean }) => {
			migrateCalls.push(body);

			return Promise.resolve(
				body.dryRun
					? {
							dryRun: true,
							summary: { ok: 0, failed: 0, skipped: 0 },
							to: body.to,
							results: [{ id: "file-1", status: "wouldApply" as const }],
						}
					: { dryRun: false, summary: { ok: 1, failed: 0, skipped: 0 }, to: body.to, results: [{ id: "file-1", status: "ok" as const }] },
			);
		},
	}),
	useCleanupOrphanTrickplay: () => ({
		isPending: false,
		mutateAsync: (body: { dryRun?: boolean }) => {
			cleanupCalls.push(body);

			return Promise.resolve(
				body.dryRun
					? { dryRun: true, deleted: 0, bytes: 0, paths: ["/orphans/a", "/orphans/b"] }
					: { dryRun: false, deleted: 2, bytes: 10, paths: ["/orphans/a", "/orphans/b"] },
			);
		},
	}),
}));

await mock.module("@/pages/admin/admin-ui", () => ({
	AdminPageHeader: MockAdminPageHeader,
	AdminSection: MockAdminSection,
	AdminStatCard: MockAdminStatCard,
}));

await mock.module("@/components/confirm-action", () => ({
	ConfirmAction: MockConfirmAction,
}));

await mock.module("@/components/ui/select", () => ({
	Select: MockSelect,
	SelectContent: MockSelectContent,
	SelectGroup: MockSelectGroup,
	SelectItem: MockSelectItem,
	SelectTrigger: MockSelectTrigger,
	SelectValue: MockSelectValue,
}));

const { fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: AdminDerivativesPage } = await import("@/pages/admin/derivatives/derivatives-page");

afterEach(() => {
	cleanupCalls.length = 0;
	migrateCalls.length = 0;
	summaryError = null;
	summaryPresent = true;
});
registerDomSuite(() => mock.restore());
afterAll(() => unregisterDom());

describe("orphaned trickplay directories", () => {
	test("a successful delete clears the preview and disables the delete button", async () => {
		const view = render(<AdminDerivativesPage />);

		const deleteButton = () => view.getByRole("button", { name: "Delete listed directories" }) as HTMLButtonElement;

		expect(deleteButton().disabled).toBe(true);

		// The orphans section's Preview is the second one on the page.
		fireEvent.click(view.getAllByRole("button", { name: "Preview" })[1] as HTMLElement);
		await waitFor(() => expect(view.getByText("/orphans/a")).toBeTruthy());
		expect(deleteButton().disabled).toBe(false);

		fireEvent.click(view.getByRole("button", { name: "Delete orphan directories?" }));
		await waitFor(() => expect(view.queryByText("/orphans/a")).toBeNull());

		expect(cleanupCalls).toEqual([{ dryRun: true }, { paths: ["/orphans/a", "/orphans/b"] }]);
		expect(deleteButton().disabled).toBe(true);
	});
});

describe("trickplay storage migration preview", () => {
	test("applying sends the same target that was previewed", async () => {
		const view = render(<AdminDerivativesPage />);

		// The migration section's Preview is the first one on the page.
		fireEvent.click(view.getAllByRole("button", { name: "Preview" })[0] as HTMLElement);
		await waitFor(() => expect(view.getByText(FILE_ROW)).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "Move trickplay previews?" }));

		await waitFor(() => expect(migrateCalls).toEqual([{ to: "sidecar", dryRun: true }, { to: "sidecar" }]));
	});

	test("changing the destination hides the preview taken for the previous one", async () => {
		const view = render(<AdminDerivativesPage />);

		fireEvent.click(view.getAllByRole("button", { name: "Preview" })[0] as HTMLElement);
		await waitFor(() => expect(view.getByText(FILE_ROW)).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "Switch destination" }));

		expect(view.queryByText(FILE_ROW)).toBeNull();

		fireEvent.click(view.getAllByRole("button", { name: "Preview" })[0] as HTMLElement);
		await waitFor(() => expect(view.getByText(FILE_ROW)).toBeTruthy());
		expect(migrateCalls.at(-1)).toEqual({ to: "global", dryRun: true });
	});
});

// The Refresh button is the nominal refetch path on this page: a failed
// refresh must not delete the summary cards it was meant to refresh.
describe("derivatives summary cache gate", () => {
	test("a failed refresh with a cached summary keeps the cards", () => {
		summaryError = new Error("refetch failed");
		const view = render(<AdminDerivativesPage />);

		expect(view.getByText("Preview generations: 1")).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a failed read without a cached summary shows the error state", () => {
		summaryError = new Error("load failed");
		summaryPresent = false;
		const view = render(<AdminDerivativesPage />);

		expect(view.getByText("Could not load data")).toBeTruthy();
		expect(view.queryByText("Preview generations: 1")).toBeNull();
	});
});
