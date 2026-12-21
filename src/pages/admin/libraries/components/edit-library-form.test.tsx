import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { LibraryWithRelations } from "@reelvault/sdk/common";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The reworked editor keeps every existing action: saving, cancelling and the
 * new danger-zone delete. Health is read from the server, not recomputed locally. */

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, fireEvent, render, screen, waitFor, within } = await import("@testing-library/react");

const updateLibrary = mock<(args: unknown) => Promise<void>>();
const deleteLibrary = mock<(id: string) => Promise<void>>();

beforeAll(async () => {
	const librariesHook = await import("@/client/hooks/use-libraries");
	await mock.module("@/client/hooks/use-libraries", () => ({
		...librariesHook,
		useAdminLibraries: () => ({ updateLibrary, deleteLibrary, isUpdating: false }),
	}));

	const providersHook = await import("@/client/hooks/use-admin-providers");
	await mock.module("@/client/hooks/use-admin-providers", () => ({
		...providersHook,
		useAdminMetadataProviders: () => ({
			data: [
				{ id: "tmdb", name: "TMDB", version: "1", pluginId: "tmdb-plugin", priority: 10, enabled: true },
				{ id: "tvdb", name: "TVDB", version: "1", pluginId: "tvdb-plugin", priority: 20, enabled: false },
			],
		}),
	}));
});

afterEach(() => {
	cleanup();
	updateLibrary.mockReset();
	deleteLibrary.mockReset();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const { EditLibraryForm } = await import("@/pages/admin/libraries/components/edit-library-form");

function library(): LibraryWithRelations {
	return {
		id: "lib-1",
		name: "Films",
		type: "movies",
		imageId: null,
		icon: null,
		configuration: {
			sidecarFlavor: "reelvault",
			metadataLanguage: null,
			metadataStorageMode: "database",
		},
		sortOrder: 0,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		paths: [
			{
				id: "path-1",
				libraryId: "lib-1",
				path: "/media/films",
				stableKey: "key-1",
				isActive: true,
				metadataStorageMode: null,
				createdAt: "2026-01-01T00:00:00.000Z",
				updatedAt: "2026-01-01T00:00:00.000Z",
			},
		],
	};
}

describe("library editor actions", () => {
	test("each provider row names its priority field and its enabled switch", () => {
		const view = render(<EditLibraryForm library={library()} onClose={() => undefined} />);

		expect(view.getByRole("spinbutton", { name: "Priority of TMDB" })).toBeTruthy();
		expect(view.getByRole("spinbutton", { name: "Priority of TVDB" })).toBeTruthy();
		expect(view.getByRole("switch", { name: "Turn TMDB on or off" })).toBeTruthy();
		expect(view.getByRole("switch", { name: "Turn TVDB on or off" })).toBeTruthy();
		// The visible provider label is tied to that row's priority field.
		expect(view.getByText("TMDB").getAttribute("for")).toBe(view.getByRole("spinbutton", { name: "Priority of TMDB" }).id);
	});

	test("renders the sectioned form with the server health count", () => {
		const view = render(<EditLibraryForm library={library()} onClose={() => undefined} invalidPathCount={1} />);

		expect(view.getByText("Identity & type")).toBeTruthy();
		expect(view.getByText("Source paths")).toBeTruthy();
		expect(view.getByText("Metadata & sidecars")).toBeTruthy();
		expect(view.getByText("Danger zone")).toBeTruthy();
		expect(view.getByText("1 invalid")).toBeTruthy();
		expect((view.getByRole("button", { name: "Save changes" }) as HTMLButtonElement).disabled).toBe(true);
		expect(view.getByRole("button", { name: "Cancel" })).toBeTruthy();
	});

	test("the danger zone deletes the library and returns to the list", async () => {
		deleteLibrary.mockResolvedValue(undefined);
		const onClose = mock();
		const view = render(<EditLibraryForm library={library()} onClose={onClose} />);

		fireEvent.click(await view.findByRole("button", { name: "Delete library" }));
		const dialog = await screen.findByRole("alertdialog");
		fireEvent.click(within(dialog).getByRole("button", { name: "Delete library" }));

		await waitFor(() => expect(deleteLibrary).toHaveBeenCalledWith("lib-1"));
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
	});

	test("saving sends the current form values with the library id", async () => {
		updateLibrary.mockResolvedValue(undefined);
		const onClose = mock();
		const view = render(<EditLibraryForm library={library()} onClose={onClose} />);

		fireEvent.change(view.getByLabelText("Library name"), { target: { value: "Renamed films" } });
		expect(view.getByText("Renamed films")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() =>
			expect(updateLibrary).toHaveBeenCalledWith({
				id: "lib-1",
				data: {
					name: "Renamed films",
					type: "movies",
					sidecarFlavor: "reelvault",
					metadataLanguage: null,
					trickplayStorageMode: null,
					trickplayAutoOnRefresh: null,
					subtitleStorageMode: null,
					paths: [{ path: "/media/films" }],
				},
			}),
		);
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
	});

	test("a failed save shows the server's reason inline and keeps the form open", async () => {
		const { ReelVaultError } = await import("@reelvault/sdk/client");
		updateLibrary.mockRejectedValue(new ReelVaultError(409, "Conflict", { code: "library.name_conflict" }, "/v1/libraries/lib-1"));
		const onClose = mock(() => undefined);
		const view = render(<EditLibraryForm library={library()} onClose={onClose} />);

		fireEvent.change(view.getByLabelText("Library name"), { target: { value: "Renamed films" } });
		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() => expect(view.getByText("A library with this name already exists")).toBeTruthy());
		expect(onClose).not.toHaveBeenCalled();
	});

	test("a failed save without a translated message falls back to a generic inline error", async () => {
		updateLibrary.mockRejectedValue(undefined);
		const onClose = mock(() => undefined);
		const view = render(<EditLibraryForm library={library()} onClose={onClose} />);

		fireEvent.change(view.getByLabelText("Library name"), { target: { value: "Renamed films" } });
		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() => expect(view.getByText("Could not update the library.")).toBeTruthy());
		expect(onClose).not.toHaveBeenCalled();
	});

	test("a blank extra path row is ignored by validation while the filled path still saves", async () => {
		updateLibrary.mockResolvedValue(undefined);
		const onClose = mock();
		const view = render(<EditLibraryForm library={library()} onClose={onClose} />);

		fireEvent.change(view.getByLabelText("Library name"), { target: { value: "Renamed films" } });
		fireEvent.click(view.getByRole("button", { name: "Add directory" }));
		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() => expect(updateLibrary).toHaveBeenCalledTimes(1));
		expect(updateLibrary.mock.calls[0]?.[0]).toMatchObject({
			data: { name: "Renamed films", paths: [{ path: "/media/films" }] },
		});
		await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
	});

	test("a path entered with surrounding whitespace is sent trimmed", async () => {
		updateLibrary.mockResolvedValue(undefined);
		const view = render(<EditLibraryForm library={library()} onClose={() => undefined} />);

		fireEvent.change(view.getByDisplayValue("/media/films"), { target: { value: "  /media/movies  " } });
		fireEvent.click(view.getByRole("button", { name: "Save changes" }));

		await waitFor(() =>
			expect(updateLibrary).toHaveBeenCalledWith({
				id: "lib-1",
				data: {
					name: "Films",
					type: "movies",
					sidecarFlavor: "reelvault",
					metadataLanguage: null,
					trickplayStorageMode: null,
					trickplayAutoOnRefresh: null,
					subtitleStorageMode: null,
					paths: [{ path: "/media/movies" }],
				},
			}),
		);
	});
});
