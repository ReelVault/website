import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { MediaMarker } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

const router = await import("@tanstack/react-router");
const navigations: unknown[] = [];
await mock.module("@tanstack/react-router", () => ({
	...router,
	Link: TestLink,
	useParams: () => ({ id: "marker-1" }),
	useSearch: () => ({ file: "file-1" }),
	useNavigate: () => (options: unknown) => {
		navigations.push(options);

		return Promise.resolve();
	},
}));

const original: MediaMarker = {
	id: "marker-1",
	mediaFileId: "file-1",
	type: "intro",
	startSeconds: 5,
	endSeconds: 20,
	label: "Opening",
	source: "manual",
	pluginId: null,
	createdAt: "2026-01-01T10:00:00Z",
	updatedAt: "2026-01-01T10:00:00Z",
};
const other: MediaMarker = {
	...original,
	id: "marker-2",
	type: "credits",
	startSeconds: 100,
	endSeconds: 130,
	label: null,
	source: "plugin",
	pluginId: "org.reelvault.markers",
};
let fileMarkers: MediaMarker[] = [];
let markersFailedWithoutData = false;
let markersFailedWithData = false;
let markersRefetchCalls = 0;
const saved: Array<{ mediaFileId: string; updatedMarkers: object[] }> = [];

await mock.module("@/client/client", () => ({
	reelvault: {
		media: {
			listMarkersForMediaFile: () => Promise.resolve(fileMarkers),
		},
	},
}));

await mock.module("@/client/hooks/use-admin-markers", () => ({
	useAdminFileMarkers: () => ({
		data: markersFailedWithoutData ? undefined : fileMarkers,
		isLoading: false,
		isError: markersFailedWithoutData || markersFailedWithData,
		error: markersFailedWithoutData || markersFailedWithData ? new Error("offline") : null,
		refetch: () => {
			markersRefetchCalls++;

			return Promise.resolve();
		},
	}),
	useAdminSetMarkers: () => ({
		isPending: false,
		mutateAsync: (input: { mediaFileId: string; updatedMarkers: object[] }) => {
			saved.push(input);

			return Promise.resolve();
		},
	}),
}));

const { default: MarkerCreatePage } = await import("@/pages/admin/markers/marker-create-page");
const { default: MarkerEditPage } = await import("@/pages/admin/markers/marker-edit-page");

afterEach(() => {
	fileMarkers = [];
	markersFailedWithoutData = false;
	markersFailedWithData = false;
	markersRefetchCalls = 0;
	saved.length = 0;
	navigations.length = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("marker full pages", () => {
	test("create appends a manual marker to the whole file list", async () => {
		fileMarkers = [other];
		const view = render(<MarkerCreatePage />);

		expect(view.getByRole("heading", { level: 1, name: "Add marker" })).toBeTruthy();
		expect(view.queryByRole("dialog")).toBeNull();

		fireEvent.change(view.getByLabelText("Media file ID (MediaFileId)"), { target: { value: " file-2 " } });
		fireEvent.change(view.getByLabelText("Start (seconds)"), { target: { value: "12" } });
		fireEvent.change(view.getByLabelText("End (seconds)"), { target: { value: "42" } });
		fireEvent.change(view.getByLabelText("Optional description / label"), { target: { value: "  New intro  " } });
		await act(async () => {
			fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);
			await Promise.resolve();
		});

		expect(saved).toEqual([
			{
				mediaFileId: "file-2",
				updatedMarkers: [
					{ type: "credits", startSeconds: 100, endSeconds: 130, label: undefined, source: "plugin", pluginId: "org.reelvault.markers" },
					{ type: "intro", startSeconds: 12, endSeconds: 42, label: "New intro", source: "manual" },
				],
			},
		]);
		expect(navigations.length).toBeGreaterThan(0);
	});

	test("create rejects an end before the start without saving", () => {
		const view = render(<MarkerCreatePage />);
		fireEvent.change(view.getByLabelText("Media file ID (MediaFileId)"), { target: { value: "file-2" } });
		fireEvent.change(view.getByLabelText("Start (seconds)"), { target: { value: "30" } });
		fireEvent.change(view.getByLabelText("End (seconds)"), { target: { value: "10" } });
		fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);

		expect(view.getByRole("alert").textContent).toContain("The end time cannot be before the start time.");
		expect(saved).toEqual([]);
	});

	test("create accepts a zero-length marker where end equals start, matching the server", async () => {
		const view = render(<MarkerCreatePage />);
		fireEvent.change(view.getByLabelText("Media file ID (MediaFileId)"), { target: { value: "file-2" } });
		fireEvent.change(view.getByLabelText("Start (seconds)"), { target: { value: "30" } });
		fireEvent.change(view.getByLabelText("End (seconds)"), { target: { value: "30" } });
		await act(async () => {
			fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);
			await Promise.resolve();
		});

		expect(saved).toEqual([
			{
				mediaFileId: "file-2",
				updatedMarkers: [{ type: "intro", startSeconds: 30, endSeconds: 30, label: undefined, source: "manual" }],
			},
		]);
	});

	test("edit replaces only the selected marker and keeps plugin metadata", async () => {
		fileMarkers = [original, other];
		const view = render(<MarkerEditPage />);

		expect(view.getByRole("heading", { level: 1, name: "Editing marker" })).toBeTruthy();
		expect((view.getByLabelText("Media file ID (MediaFileId)") as HTMLInputElement).disabled).toBe(true);
		expect(view.queryByRole("dialog")).toBeNull();

		fireEvent.change(view.getByLabelText("End (seconds)"), { target: { value: "25" } });
		await act(async () => {
			fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);
			await Promise.resolve();
		});

		expect(saved).toEqual([
			{
				mediaFileId: "file-1",
				updatedMarkers: [
					{ type: "intro", startSeconds: 5, endSeconds: 25, label: "Opening", source: "manual", pluginId: undefined },
					{ type: "credits", startSeconds: 100, endSeconds: 130, label: undefined, source: "plugin", pluginId: "org.reelvault.markers" },
				],
			},
		]);
	});

	test("a failed refetch with cached data keeps the form and its draft behind a retryable note", () => {
		fileMarkers = [original, other];
		const view = render(<MarkerEditPage />);

		fireEvent.change(view.getByLabelText("End (seconds)"), { target: { value: "33" } });

		markersFailedWithData = true;
		view.rerender(<MarkerEditPage />);

		expect(view.getByText("Could not fetch markers")).toBeTruthy();
		expect(view.getByRole("heading", { level: 1, name: "Editing marker" })).toBeTruthy();
		expect((view.getByLabelText("End (seconds)") as HTMLInputElement).value).toBe("33");

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(markersRefetchCalls).toBe(1);
	});

	test("a failed first read still shows the full error state with a retry", () => {
		markersFailedWithoutData = true;
		const view = render(<MarkerEditPage />);

		expect(view.queryByRole("heading", { level: 1, name: "Editing marker" })).toBeNull();
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(markersRefetchCalls).toBe(1);
	});
});
