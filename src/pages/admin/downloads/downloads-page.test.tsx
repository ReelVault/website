import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { AdminDownloadJob } from "@reelvault/sdk";
import type { ReactNode } from "react";
import type AdminDownloadsPageType from "@/pages/admin/downloads/downloads-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Admin controls follow the action decisions on the server DTO. A viewer's role
 * never decides what a button does: `allowed` disables it and `reason` explains
 * why. These tests render the real controls with allowed and refused decisions.
 * Mocks are installed in `beforeAll` so other UI test files' module stubs cannot
 * leak into the components under test.
 */

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noop = () => Promise.resolve();

function TestLink({ children, className }: { children: ReactNode; className?: string }) {
	return <span className={className}>{children}</span>;
}

let downloadJobsFixture: AdminDownloadJob[] = [];
let AdminDownloadsPageComponent: typeof AdminDownloadsPageType;

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useNavigate: () => () => Promise.resolve(),
		useSearch: () => ({}),
	}));

	const downloadHooks = await import("@/client/hooks/use-downloads");
	await mock.module("@/client/hooks/use-downloads", () => ({
		...downloadHooks,
		useAdminDownloadJobs: () => ({
			data: {
				data: downloadJobsFixture,
				counts: { pending: 0, processing: 0, completed: 0, failed: downloadJobsFixture.length, cancelled: 0 },
				totalPages: 1,
			},
			isLoading: false,
			isFetching: false,
			isError: false,
			error: null,
			refetch: noop,
		}),
		useAdminDeleteDownloadJob: () => ({ mutateAsync: noop }),
	}));

	({ default: AdminDownloadsPageComponent } = await import("@/pages/admin/downloads/downloads-page"));

	// The delete trigger is a lazily loaded confirmation; warm it here (the
	// combined file's earlier tests used to do this) so the first render is sync.
	const { ConfirmAction } = await import("@/components/confirm-action");
	const warmUp = render(
		<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => undefined} />,
	);
	await warmUp.findByRole("button", { name: "Warm up" });
	warmUp.unmount();
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function downloadJob(actions: NonNullable<AdminDownloadJob["actions"]>, status: AdminDownloadJob["status"]): AdminDownloadJob {
	return {
		id: "job-1",
		mediaFileId: "file-1",
		metadataId: "meta-1",
		profileId: "profile-1",
		quality: "original",
		status,
		progressPercent: 0,
		sizeBytes: null,
		fileName: "movie.mkv",
		downloadUrl: null,
		errorCode: null,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		actions,
	};
}

describe("admin download actions", () => {
	test("delete follows the server decision and a retry reason stays visible", () => {
		downloadJobsFixture = [
			downloadJob(
				{
					delete: { allowed: false, reason: "permission.denied" },
					refresh: { allowed: false, reason: "download.not_retryable" },
				},
				"failed",
			),
		];
		const view = render(<AdminDownloadsPageComponent />);

		expect((view.getByRole("button", { name: "Delete download job movie.mkv" }) as HTMLButtonElement).disabled).toBe(true);
		expect(view.queryByRole("button", { name: "Delete file" })).toBeNull();
		expect(view.getByText("You don't have permission to do this.")).toBeTruthy();
		expect(view.getByText("This download cannot be retried. Start a new download instead.")).toBeTruthy();
		expect(view.getByRole("group", { name: "Filter downloads by status" })).toBeTruthy();
	});
});
