import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { ActiveSession } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";
import { toast } from "@/utils/toast-facade";

/**
 * The real sessions hook owns the failure toast. A failed revoke must reach
 * ConfirmAction as a rejection so the dialog stays open (and the failure is
 * toasted exactly once by the hook) — swallowing it in the page handler
 * closed the dialog as if the revoke had succeeded.
 */

ensureDom();
overwriteGetLocale(() => "en");
spyOn(toast, "success").mockImplementation(() => null);

const session: ActiveSession = {
	id: "s1",
	ipAddress: "192.0.2.1",
	userAgent: "Phone Browser",
	createdAt: "2026-01-01T00:00:00.000Z",
	updatedAt: "2026-01-02T00:00:00.000Z",
	expiresAt: "2026-02-01T00:00:00.000Z",
	isCurrent: false,
};

const failure = new Error("network down");
let revokeImpl: (id: string) => Promise<void> = () => Promise.resolve();
let revokeOthersImpl: () => Promise<void> = () => Promise.resolve();
let sessionTotal = 1;

const revokeSession = mock((id: string) => revokeImpl(id));
const revokeOtherSessions = mock(() => revokeOthersImpl());

await mockClientResource({
	me: {
		listSessions: () => Promise.resolve({ data: [session], total: sessionTotal }),
		revokeSession,
		revokeOtherSessions,
	},
});

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
	toastSuccess: mock(),
}));

const { act, cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { ConfirmAction } = await import("@/components/confirm-action");

// The confirmation content is a lazy chunk; warm it here so the first open is sync.
const warmUp = render(
	<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => null} />,
);
await warmUp.findByRole("button", { name: "Warm up" });
warmUp.unmount();

const { default: DevicesPage } = await import("@/pages/user/devices/devices-page");

let queryClient: QueryClient;

function renderPage() {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	return render(
		<QueryClientProvider client={queryClient}>
			<DevicesPage />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	mock.clearAllMocks();
	toastErrors.length = 0;
	revokeImpl = () => Promise.resolve();
	revokeOthersImpl = () => Promise.resolve();
	sessionTotal = 1;
});

afterEach(() => {
	cleanup();
	queryClient.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("devices page revoke confirmation", () => {
	test("a failed session revoke keeps the confirmation dialog open and toasts once", async () => {
		revokeImpl = () => Promise.reject(failure);
		const view = renderPage();
		const scope = within(view.baseElement);

		fireEvent.click(await view.findByRole("button", { name: "Log out device Phone Browser" }));
		const dialog = await scope.findByRole("alertdialog", {}, { timeout: 5000 });
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Log out" }));
			await new Promise((resolve) => {
				setTimeout(resolve, 50);
			});
		});

		expect(revokeSession).toHaveBeenCalledWith("s1");
		expect(scope.getByRole("alertdialog")).toBe(dialog);
		expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Log out" }).disabled).toBe(false);
		// Exactly one owner: the hook's onError toast, nothing from page or card.
		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.toast_device_logout_failed());
		expect(toastErrors[0]?.error).toBe(failure);
	});

	test("a successful session revoke closes the confirmation dialog", async () => {
		const view = renderPage();
		const scope = within(view.baseElement);

		fireEvent.click(await view.findByRole("button", { name: "Log out device Phone Browser" }));
		const dialog = await scope.findByRole("alertdialog", {}, { timeout: 5000 });
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Log out" }));
			await Promise.resolve();
		});

		await waitFor(() => expect(scope.queryByRole("alertdialog")).toBeNull(), { timeout: 3000 });
		expect(revokeSession).toHaveBeenCalledWith("s1");
		expect(toastErrors).toHaveLength(0);
	});

	test("a failed revoke-others keeps its confirmation dialog open and toasts once", async () => {
		sessionTotal = 2;
		revokeOthersImpl = () => Promise.reject(failure);
		const view = renderPage();
		const scope = within(view.baseElement);

		fireEvent.click(await view.findByRole("button", { name: "Log out the rest" }));
		const dialog = await scope.findByRole("alertdialog", {}, { timeout: 5000 });
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Log out the rest" }));
			await new Promise((resolve) => {
				setTimeout(resolve, 50);
			});
		});

		expect(revokeOtherSessions).toHaveBeenCalled();
		expect(scope.getByRole("alertdialog")).toBe(dialog);
		expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Log out the rest" }).disabled).toBe(false);
		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.user_logout_rest_failed());
		expect(toastErrors[0]?.error).toBe(failure);
	});
});
