import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";
import type { ComponentProps, ReactNode } from "react";

import type { SetupRestorePreview, SetupRestoreQueuedResponse } from "@/client/local-api";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Clean-install restore: clear preview, confirm and restart states before an administrator exists. */

ensureDom();
overwriteGetLocale(() => "en");

const router = await import("@tanstack/react-router");
function TestLink({ to, children }: { to: string; children?: ReactNode }) {
	return <a href={to}>{children}</a>;
}
await mock.module("@tanstack/react-router", () => ({ ...router, Link: TestLink }));

interface PreviewArgs {
	body: { fileName: string; pathRemap?: Array<{ from: string; to: string }>; force?: boolean };
	setupToken: string;
}

interface ConfirmArgs extends PreviewArgs {
	confirmToken: string;
}

const previewCalls: PreviewArgs[] = [];
const confirmCalls: ConfirmArgs[] = [];

function mutationState<TData, TArgs>() {
	return {
		data: undefined as TData | undefined,
		isPending: false,
		isError: false,
		error: null as Error | null,
		reset: mock(() => undefined),
		mutate: mock((_args: TArgs) => undefined),
		mutateAsync: mock((_args: TArgs) => Promise.resolve(undefined as TData | undefined)),
	};
}

let previewMutation = mutationState<SetupRestorePreview, PreviewArgs>();
let confirmMutation = mutationState<SetupRestoreQueuedResponse, ConfirmArgs>();

await mock.module("@/client/hooks/use-setup-restore", () => ({
	useSetupRestore: () => ({ previewMutation, confirmMutation }),
}));

const { act, cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");
const { SetupRestoreDialog } = await import("@/pages/setup/components/setup-restore-dialog");

const PREVIEW: SetupRestorePreview = {
	fileName: "nightly.sqlite",
	manifestStatus: "valid",
	backup: {
		fileName: "nightly.sqlite",
		sizeBytes: 2_097_152,
		createdAt: "2026-11-29T00:00:00.000Z",
		serverVersion: "1.7.0",
		schemaVersion: "1.7.0_release",
		migrationTags: ["1.7.0_release"],
	},
	tables: [{ table: "users", rows: 2 }],
	migration: { direction: "same", backupApplied: 1, liveApplied: 1, liveTotal: 1, pendingAfterRestore: 0, backupTags: ["1.7.0_release"] },
	activeStreams: 0,
	blockedByStreams: false,
	diskSpace: { requiredBytes: 4_096, availableBytes: 1_000_000, sufficient: true },
	pathRemap: { mappings: [], rewrites: { libraryPaths: 0, mediaFiles: 0 }, unmappedRoots: [] },
	secretFingerprintMismatch: false,
	missingSecretFingerprint: true,
	confirmToken: "confirm-1",
	expiresAt: "2026-12-19T12:00:00.000Z",
	operationId: "op-1",
};

const QUEUED: SetupRestoreQueuedResponse = {
	success: true,
	restarting: true,
	restoredFrom: "nightly.sqlite",
	preRestoreBackup: "pre-restore.sqlite",
	manifestStatus: "valid",
};

function resetMutations() {
	previewMutation = mutationState<SetupRestorePreview, PreviewArgs>();
	previewMutation.mutate = mock((args: PreviewArgs) => {
		previewCalls.push(args);
	});
	previewMutation.mutateAsync = mock((args: PreviewArgs) => {
		previewCalls.push(args);

		return Promise.resolve(undefined);
	});
	confirmMutation = mutationState<SetupRestoreQueuedResponse, ConfirmArgs>();
	confirmMutation.mutate = mock((args: ConfirmArgs) => {
		confirmCalls.push(args);
	});
	confirmMutation.mutateAsync = mock((args: ConfirmArgs) => {
		confirmCalls.push(args);

		return Promise.resolve(undefined);
	});
	previewCalls.length = 0;
	confirmCalls.length = 0;
}

async function dialog(view: ReturnType<typeof render>) {
	await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());

	return within(view.baseElement);
}

function renderDialog(overrides: Partial<ComponentProps<typeof SetupRestoreDialog>> = {}) {
	return render(
		<SetupRestoreDialog
			open
			onOpenChange={() => undefined}
			tokenRequired={false}
			setupToken=""
			onSetupTokenChange={() => undefined}
			{...overrides}
		/>,
	);
}

afterEach(() => {
	cleanup();
	resetMutations();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("SetupRestoreDialog", () => {
	test("validates the file name and setup token before previewing", async () => {
		const view = renderDialog({ tokenRequired: true });
		const scope = await dialog(view);

		fireEvent.click(scope.getByRole("button", { name: m.setup_restore_preview() }));

		expect(scope.getByText(m.setup_restore_file_required())).toBeTruthy();
		expect(scope.getByText(m.setup_restore_token_required())).toBeTruthy();
		expect(previewCalls).toEqual([]);
	});

	test("previews with the setup token, confirms with the plan token and shows the restart state", async () => {
		const onSetupTokenChange = mock((_value: string) => undefined);
		const view = renderDialog({ tokenRequired: true, setupToken: "token-1", onSetupTokenChange });
		let scope = await dialog(view);

		fireEvent.change(scope.getByLabelText(m.setup_restore_file_label()), { target: { value: " nightly.sqlite " } });
		fireEvent.click(scope.getByRole("button", { name: m.setup_restore_preview() }));

		expect(previewCalls).toEqual([{ body: { fileName: "nightly.sqlite" }, setupToken: "token-1" }]);

		previewMutation = { ...previewMutation, data: PREVIEW };
		view.rerender(
			<SetupRestoreDialog open onOpenChange={() => undefined} tokenRequired setupToken="token-1" onSetupTokenChange={onSetupTokenChange} />,
		);
		scope = await dialog(view);

		expect(scope.getByText("2")).toBeTruthy();
		expect(scope.getByText(m.admin_database_restore_fingerprint_hint({ operationId: "op-1" }))).toBeTruthy();

		const phrase = m.maintenance_confirm_phrase();
		const phraseInput = view.baseElement.querySelector<HTMLInputElement>("#maintenance-confirm-phrase");
		expect(phraseInput).not.toBeNull();
		fireEvent.change(phraseInput ?? document.body, { target: { value: phrase } });
		await act(async () => {
			fireEvent.click(scope.getByRole("button", { name: m.setup_restore_confirm() }));
			await Promise.resolve();
		});

		expect(confirmCalls).toEqual([
			{
				body: { fileName: "nightly.sqlite" },
				setupToken: "token-1",
				confirmToken: "confirm-1",
			},
		]);

		confirmMutation = { ...confirmMutation, data: QUEUED };
		view.rerender(
			<SetupRestoreDialog open onOpenChange={() => undefined} tokenRequired setupToken="token-1" onSetupTokenChange={onSetupTokenChange} />,
		);
		scope = await dialog(view);

		expect(scope.getByText(m.setup_restore_restarting())).toBeTruthy();
		expect(scope.getByText(m.setup_restore_restart_description({ fileName: "nightly.sqlite" }))).toBeTruthy();
		expect(scope.getByText(m.setup_restore_restart_pre_backup({ fileName: "pre-restore.sqlite" }))).toBeTruthy();
		expect(scope.getByRole("link", { name: m.setup_go_to_login() }).getAttribute("href")).toBe("/auth/login");
	});

	test("shows a preview failure and clears it when the file name changes", async () => {
		const view = renderDialog();
		const scope = await dialog(view);
		fireEvent.change(scope.getByLabelText(m.setup_restore_file_label()), { target: { value: "nightly.sqlite" } });

		const failedError = new ReelVaultError(
			404,
			"Not Found",
			{ code: "database.backup_not_found", message: "missing" },
			"http://localhost/v1/setup/restore",
		);
		previewMutation = { ...previewMutation, isError: true, error: failedError };
		view.rerender(
			<SetupRestoreDialog open onOpenChange={() => undefined} tokenRequired={false} setupToken="" onSetupTokenChange={() => undefined} />,
		);

		expect(within(view.baseElement).getByText(m.database_backup_not_found())).toBeTruthy();

		fireEvent.change(within(view.baseElement).getByLabelText(m.setup_restore_file_label()), { target: { value: "other.sqlite" } });
		expect(previewMutation.reset).toHaveBeenCalled();
	});
});
