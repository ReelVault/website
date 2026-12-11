import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, within } = await import("@testing-library/react");

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

const router = await import("@tanstack/react-router");
let editOpen = false;
const navigations: unknown[] = [];
await mock.module("@tanstack/react-router", () => ({
	...router,
	Link: TestLink,
	useParams: () => ({ id: "sub-1" }),
	useSearch: () => ({ edit: editOpen }),
	useNavigate: () => (options: unknown) => {
		navigations.push(options);

		return Promise.resolve();
	},
}));

const subtitle = {
	id: "sub-1",
	mediaFileId: "file-1",
	language: "en",
	label: "English SDH",
	format: "srt",
	type: "external",
	streamIndex: null,
	contentUrl: "/v1/subtitles/sub-1/content",
	isDefault: true,
	isForced: false,
	isHearingImpaired: true,
	createdAt: "2026-01-01T10:00:00Z",
	updatedAt: "2026-01-02T10:00:00Z",
};

const updates: Array<{ id: string; body: object }> = [];
const deletes: string[] = [];

await mock.module("@/client/hooks/use-admin-subtitles", () => ({
	useAdminSubtitle: () => ({ data: subtitle, isLoading: false, isError: false, error: null, refetch: () => Promise.resolve() }),
	useAdminUpdateSubtitle: () => ({
		isPending: false,
		mutateAsync: (input: { id: string; body: object }) => {
			updates.push(input);

			return Promise.resolve();
		},
	}),
	useAdminDeleteSubtitle: () => ({
		mutateAsync: (id: string) => {
			deletes.push(id);

			return Promise.resolve();
		},
	}),
}));

const { default: SubtitleDetailPage } = await import("@/pages/admin/subtitles/subtitle-detail-page");

afterEach(() => {
	editOpen = false;
	updates.length = 0;
	deletes.length = 0;
	navigations.length = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("subtitle detail page", () => {
	test("renders metadata and serve/download links without an editor dialog", () => {
		const view = render(<SubtitleDetailPage />);

		expect(view.getByRole("heading", { level: 1, name: "English SDH" })).toBeTruthy();
		expect(view.getByText("srt")).toBeTruthy();
		expect(view.getByText("file-1")).toBeTruthy();
		expect(view.getAllByRole("link").some((link) => link.getAttribute("href") === "/v1/subtitles/sub-1/content")).toBe(true);
		expect(view.getByRole("link", { name: "Open subtitle content" })).toBeTruthy();
		expect(view.getByRole("link", { name: "Download subtitle" })).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();
	});

	test("the edit panel sends the four metadata fields and returns to the detail page", async () => {
		editOpen = true;
		const view = render(<SubtitleDetailPage />);

		const labelInput = view.getByLabelText("Label");
		expect((labelInput as HTMLInputElement).value).toBe("English SDH");
		fireEvent.change(labelInput, { target: { value: "English SDH (edited)" } });
		await act(async () => {
			fireEvent.click(view.getByRole("button", { name: "Save" }));
			await Promise.resolve();
		});

		expect(updates).toEqual([{ id: "sub-1", body: { label: "English SDH (edited)", language: "en", isDefault: true, isForced: false } }]);
		expect(navigations.length).toBeGreaterThan(0);
		expect(view.queryByRole("dialog")).toBeNull();
	});

	test("deleting still requires a confirmation", async () => {
		const view = render(<SubtitleDetailPage />);
		// The confirm trigger is a lazy chunk, so wait for it to render.
		fireEvent.click(await view.findByRole("button", { name: "Delete" }));

		const dialog = await view.findByRole("alertdialog");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
			await Promise.resolve();
		});

		expect(deletes).toEqual(["sub-1"]);
	});
});
