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

await mock.module("@/client/hooks/use-admin-derivatives", () => ({
	useDerivativesSummary: () => ({
		summary: {
			trickplay: { generations: 1, global: 0, sidecar: 2, orphanDirectories: 2, orphanBytes: 10, withManifest: 3 },
		},
		isLoading: false,
		isFetching: false,
		error: null,
		refetch: () => Promise.resolve(),
	}),
	useMigrateTrickplayStorage: () => ({ isPending: false, mutateAsync: () => Promise.resolve({ dryRun: true, items: [] }) }),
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

const { fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: AdminDerivativesPage } = await import("@/pages/admin/derivatives/derivatives-page");

afterEach(() => {
	cleanupCalls.length = 0;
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
