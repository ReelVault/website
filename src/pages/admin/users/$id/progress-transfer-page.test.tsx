import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The progress transfer preview belongs to the body it was taken for. The
 * source/target/series fall back to the first usable query row, so a refetch
 * can change the effective body without any local handler firing; the preview
 * (and its confirmation) must hide, and confirming must send the previewed body.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");

const navigations: Array<{ to: string; params?: { id: string } }> = [];

const alice = { id: "profile-1", name: "Alice" };
const bob = { id: "profile-2", name: "Bob" };
let profiles: Array<{ id: string; name: string }> = [alice, bob];
let seriesList: Array<{ id: string; title: string }> = [{ id: "series-1", title: "Series One" }];

const queryModule = await import("@tanstack/react-query");
await mock.module("@tanstack/react-query", () => ({
	...queryModule,
	useQuery: () => ({ data: { data: seriesList }, isFetched: true }),
}));

await mock.module("@/client/hooks/use-admin-user-profiles", () => ({
	useAdminUserProfiles: () => ({ profiles }),
}));

const previewCalls: unknown[] = [];
const transferCalls: unknown[] = [];
let previewData: unknown = null;
const counts = {
	progressCopied: 12,
	progressUpdated: 3,
	progressSkipped: 1,
	historyCopied: 9,
	historyUpdated: 2,
	historySkipped: 4,
	sourceProgressDeleted: 0,
	sourceHistoryDeleted: 0,
};
await mock.module("@/client/hooks/use-admin-progress-transfer", () => ({
	useAdminProgressTransfer: () => ({
		previewMutation: {
			mutate: (value: { sourceProfileId: string; targetProfileId: string; metadataId: string; mode: string }) => {
				previewCalls.push(value);
				previewData = { ...value, counts };
			},
			reset: () => {
				previewData = null;
			},
			get data() {
				return previewData;
			},
			isPending: false,
		},
		transferMutation: {
			mutateAsync: (value: unknown) => {
				transferCalls.push(value);

				return Promise.resolve({});
			},
			isPending: false,
		},
	}),
}));

await mockRouter({
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => ({ id: "user-1" }),
	useSearch: () => ({}),
});

const ProgressTransferPage = (await import("@/pages/admin/users/$id/progress-transfer-page")).default;

// The confirmation is lazily loaded; warm it so the first open below does not suspend.
const { ConfirmAction } = await import("@/components/confirm-action");
const warmUp = render(
	<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => undefined} />,
);
fireEvent.click(await warmUp.findByRole("button", { name: "Warm up" }));
await within(warmUp.baseElement).findByRole("alertdialog");
warmUp.unmount();

beforeEach(() => {
	navigations.length = 0;
	previewCalls.length = 0;
	transferCalls.length = 0;
	previewData = null;
	profiles = [alice, bob];
	seriesList = [{ id: "series-1", title: "Series One" }];
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

const PREVIEW_RESULT = "Preview — nothing has changed yet.";

describe("progress transfer page", () => {
	test("confirming sends exactly the previewed body", async () => {
		const view = render(<ProgressTransferPage />);

		fireEvent.click(view.getByRole("button", { name: "Preview changes" }));
		await waitFor(() => expect(view.getByText(PREVIEW_RESULT)).toBeTruthy());
		expect(previewCalls).toEqual([{ sourceProfileId: "profile-1", targetProfileId: "profile-2", metadataId: "series-1", mode: "copy" }]);

		fireEvent.click(view.getByRole("button", { name: "Transfer progress" }));
		expect(await view.findByText("Transfer progress from Alice to Bob?")).toBeTruthy();
		fireEvent.click(view.getAllByRole("button", { name: "Transfer progress" }).at(-1) as Element);

		await waitFor(() =>
			expect(transferCalls).toEqual([{ sourceProfileId: "profile-1", targetProfileId: "profile-2", metadataId: "series-1", mode: "copy" }]),
		);
	});

	test("a refetch changing the derived fallbacks hides the preview and its confirmation", async () => {
		const view = render(<ProgressTransferPage />);

		fireEvent.click(view.getByRole("button", { name: "Preview changes" }));
		await waitFor(() => expect(view.getByText(PREVIEW_RESULT)).toBeTruthy());
		expect(previewCalls).toEqual([{ sourceProfileId: "profile-1", targetProfileId: "profile-2", metadataId: "series-1", mode: "copy" }]);

		// A refetch reorders the profiles; with no explicit override the derived
		// source/target fallbacks swap even though no local handler fired.
		profiles = [bob, alice];
		view.rerender(<ProgressTransferPage />);

		expect(view.queryByText(PREVIEW_RESULT)).toBeNull();
		expect(view.queryByRole("button", { name: "Transfer progress" })).toBeNull();
		expect(transferCalls).toEqual([]);
	});
});
