import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import type { PluginArchiveEntry, PluginArchiveSummary } from "@/client/hooks/use-plugin-catalog";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

// React reads browser event support when it loads, so the DOM must exist first.
ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, screen, within } = await import("@testing-library/react");

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({
	...router,
	Link: TestLink,
	useNavigate: () => () => Promise.resolve(),
}));

const calls: {
	installArchive: File[][];
	createRepository: Array<{ name: string; url: string; token?: string }>;
	updateRepository: Array<{ id: string; body: object }>;
	deleteRepository: string[];
	refreshRepository: string[];
} = {
	installArchive: [],
	createRepository: [],
	updateRepository: [],
	deleteRepository: [],
	refreshRepository: [],
};

const state = {
	repositories: [
		{
			id: "repo-1",
			name: "Community",
			url: "https://example.com/catalog.json",
			hasToken: false,
			enabled: true,
			lastRefreshedAt: null,
			lastErrorCode: null,
		},
	],
	repositoriesQuery: {
		isPending: false,
		isError: false,
		get data() {
			return state.repositories;
		},
		error: null,
		refetch: () => Promise.resolve(),
	},
	archiveEntries: [] as PluginArchiveEntry[],
	archiveSummary: null as PluginArchiveSummary | null,
	isInstallingArchive: false,
	isCreatingRepository: false,
	isUpdatingRepository: false,
	isDeletingRepository: false,
	isRefreshingRepository: false,
	installArchive: (files: File[]) => {
		calls.installArchive.push(files);
	},
	createRepository: (body: { name: string; url: string; token?: string }) => {
		calls.createRepository.push(body);

		return Promise.resolve();
	},
	updateRepository: (id: string, body: object) => {
		calls.updateRepository.push({ id, body });

		return Promise.resolve();
	},
	deleteRepository: (id: string) => {
		calls.deleteRepository.push(id);

		return Promise.resolve();
	},
	refreshRepository: (id: string) => {
		calls.refreshRepository.push(id);

		return Promise.resolve();
	},
};

await mock.module("@/client/hooks/use-plugin-catalog", () => ({ usePluginCatalog: () => state }));

const { default: PluginUploadPage } = await import("@/pages/admin/plugins/plugin-upload-page");
const { default: PluginRepositoriesPage } = await import("@/pages/admin/plugins/plugin-repositories-page");

function resetState() {
	state.repositories = [
		{
			id: "repo-1",
			name: "Community",
			url: "https://example.com/catalog.json",
			hasToken: false,
			enabled: true,
			lastRefreshedAt: null,
			lastErrorCode: null,
		},
	];
	state.archiveEntries = [];
	state.archiveSummary = null;
	state.isInstallingArchive = false;
	calls.installArchive = [];
	calls.createRepository = [];
	calls.updateRepository = [];
	calls.deleteRepository = [];
	calls.refreshRepository = [];
}

const DROPZONE_NAME = /drag & drop archives here/i;
const SKIPPED_MESSAGE = /Skipped 1 file/i;

/** Drop files through a synthetic event — happy-dom has no DataTransfer constructor. */
function dropFiles(button: HTMLElement, files: File[]) {
	fireEvent.drop(button, { dataTransfer: { files } });
}

afterEach(() => {
	resetState();
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin upload page", () => {
	test("renders the picker as a page, not an editor dialog", () => {
		const view = render(<PluginUploadPage />);

		expect(view.getByRole("heading", { level: 1, name: "Install plugins from files" })).toBeTruthy();
		expect(view.getByText("Drag & drop archives here")).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();
	});

	test("an accepted archive is queued and installed with the original file", () => {
		const view = render(<PluginUploadPage />);
		const file = new File(["archive"], "plugin.zip", { type: "application/zip" });
		dropFiles(view.getByRole("button", { name: DROPZONE_NAME }), [file]);

		const install = view.getByRole("button", { name: "Install" });
		expect((install as HTMLButtonElement).disabled).toBe(false);
		fireEvent.click(install);

		expect(calls.installArchive).toEqual([[file]]);
	});

	test("unsupported files are skipped and cannot be installed", () => {
		const view = render(<PluginUploadPage />);
		dropFiles(view.getByRole("button", { name: DROPZONE_NAME }), [new File(["x"], "notes.txt")]);

		expect(view.getByText(SKIPPED_MESSAGE)).toBeTruthy();
		expect((view.getByRole("button", { name: "Install" }) as HTMLButtonElement).disabled).toBe(true);
	});

	test("check and install results stay visible inline on the page", () => {
		const file = new File(["archive"], "broken.zip", { type: "application/zip" });
		state.archiveEntries = [{ id: "1", file, status: "failed", uploadedBytes: file.size, totalBytes: file.size, error: "Bad manifest" }];
		state.archiveSummary = {
			doneCount: 1,
			total: 1,
			currentEntry: null,
			overallPercent: 100,
			uploadedBytes: file.size,
			totalBytes: file.size,
			etaSeconds: null,
		};
		const view = render(<PluginUploadPage />);

		expect(view.getByText("Installation results")).toBeTruthy();
		expect(view.getByText("broken.zip")).toBeTruthy();
		expect(view.getByText("Bad manifest")).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();
	});
});

describe("plugin repositories page", () => {
	test("lists repositories and edits one inline without an editor dialog", async () => {
		const view = render(<PluginRepositoriesPage />);

		expect(view.getByText("Community")).toBeTruthy();
		expect(view.getByText("https://example.com/catalog.json")).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Edit repository Community" }));
		expect(view.queryByRole("button", { name: "Edit" })).toBeNull();
		const forms = [...view.container.querySelectorAll("form")];
		const editForm = forms.find((form) => within(form).queryByDisplayValue("Community") !== null);
		expect(editForm).toBeDefined();
		if (!editForm) return;

		fireEvent.change(within(editForm).getByLabelText("Manifest URL"), { target: { value: "https://example.com/next.json" } });
		await act(async () => {
			fireEvent.click(within(editForm).getByRole("button", { name: "Save" }));
			await Promise.resolve();
		});

		expect(calls.updateRepository).toEqual([{ id: "repo-1", body: { name: "Community", url: "https://example.com/next.json" } }]);
		expect(view.container.querySelectorAll("form")).toHaveLength(1);
	});

	test("the add form posts name, url and token as one create payload", async () => {
		const view = render(<PluginRepositoriesPage />);
		const forms = [...view.container.querySelectorAll("form")];
		const addForm = forms.find((form) => within(form).queryByLabelText("Name") !== null);
		expect(addForm).toBeDefined();
		if (!addForm) return;

		fireEvent.change(within(addForm).getByLabelText("Name"), { target: { value: "Private" } });
		fireEvent.change(within(addForm).getByLabelText("Manifest URL"), { target: { value: "https://example.com/private.json" } });
		fireEvent.change(within(addForm).getByLabelText("Access token (optional)"), { target: { value: "secret" } });
		await act(async () => {
			fireEvent.click(within(addForm).getByRole("button", { name: "Add repository" }));
			await Promise.resolve();
		});

		expect(calls.createRepository).toEqual([{ name: "Private", url: "https://example.com/private.json", token: "secret" }]);
		expect(within(addForm).queryByDisplayValue("Private")).toBeNull();
	});

	test("enable and refresh act on the selected repository", () => {
		const view = render(<PluginRepositoriesPage />);
		const toggle = view.getByRole("switch", { name: "Turn Community on or off" });
		expect(view.queryByRole("switch", { name: "Repository enabled" })).toBeNull();
		fireEvent.click(toggle);
		fireEvent.click(view.getByRole("button", { name: "Refresh repository Community" }));
		expect(view.queryByRole("button", { name: "Refresh now" })).toBeNull();

		expect(calls.updateRepository).toEqual([{ id: "repo-1", body: { enabled: false } }]);
		expect(calls.refreshRepository).toEqual(["repo-1"]);
	});

	test("remove still goes through a confirmation dialog", async () => {
		const view = render(<PluginRepositoriesPage />);
		// The confirmation is a lazy chunk: the trigger renders once it has loaded.
		// The trigger is named by its repository; the dialog's confirm stays generic.
		fireEvent.click(await view.findByRole("button", { name: "Remove repository Community" }));

		const dialog = await screen.findByRole("alertdialog");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Remove repository" }));
			await Promise.resolve();
		});

		expect(calls.deleteRepository).toEqual(["repo-1"]);
	});
});
