import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The dialog owns its season/episode reads: a failed read must say so with a
 * retry instead of hiding the episode picker or leaving it empty, while the
 * whole-title save stays available either way.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const react = await import("react");

let seasonsFailed = false;
let episodesFailed = false;
let seasonsRefetchCalls = 0;
let episodesRefetchCalls = 0;

const seasonRows = [{ id: "season-1", seasonNumber: 1 }];
const episodeRows = [{ id: "ep-1", seasonId: "season-1", episodeNumber: 1, title: "Pilot" }];

await mock.module("@/client/hooks/use-seasons", () => ({
	useSeasons: () =>
		seasonsFailed
			? {
					data: undefined,
					isError: true,
					refetch: () => {
						seasonsRefetchCalls += 1;

						return Promise.resolve();
					},
				}
			: { data: { data: seasonRows }, isError: false, refetch: () => Promise.resolve() },
}));

await mock.module("@/client/hooks/use-episodes", () => ({
	useEpisodesIndex: () =>
		episodesFailed
			? {
					data: undefined,
					isError: true,
					refetch: () => {
						episodesRefetchCalls += 1;

						return Promise.resolve();
					},
				}
			: { data: { data: episodeRows }, isError: false, refetch: () => Promise.resolve() },
}));

await mock.module("@/client/hooks/use-title-history", () => ({
	useAddTitleHistory: () => ({ mutateAsync: () => Promise.resolve(), isPending: false }),
}));

function MockSelect({ children }: { children: ReactNode }) {
	return react.createElement("div", { "data-testid": "episode-select" }, children);
}

function MockSelectTrigger({ children, id }: { children: ReactNode; id?: string }) {
	return react.createElement("div", { id }, children);
}

function MockSelectValue({ placeholder }: { placeholder?: string }) {
	return react.createElement("span", null, placeholder);
}

function MockSelectContent({ children }: { children: ReactNode }) {
	return react.createElement("div", null, children);
}

function MockSelectItem({ value, children }: { value: string; children: ReactNode }) {
	return react.createElement("div", { "data-value": value }, children);
}

await mock.module("@/components/ui/select", () => ({
	Select: MockSelect,
	SelectTrigger: MockSelectTrigger,
	SelectValue: MockSelectValue,
	SelectContent: MockSelectContent,
	SelectItem: MockSelectItem,
}));

const { DetailsAddViewingDialog } = await import("@/pages/web/details/components/details-add-viewing-dialog");

beforeEach(() => {
	seasonsFailed = false;
	episodesFailed = false;
	seasonsRefetchCalls = 0;
	episodesRefetchCalls = 0;
});

afterEach(() => {
	cleanup();
});

registerDomSuite(() => {
	mock.restore();
});

function renderDialog() {
	return render(<DetailsAddViewingDialog metadataId="title-1" open onOpenChange={() => undefined} />);
}

describe("details add-viewing dialog query states", () => {
	test("a failed seasons read shows a retry and no episode picker, but keeps the whole-title save", async () => {
		seasonsFailed = true;
		const view = renderDialog();

		expect(await view.findByText("Could not fetch seasons.")).toBeTruthy();
		expect(view.queryByTestId("episode-select")).toBeNull();
		expect(view.getByRole("button", { name: "Add a viewing" }).hasAttribute("disabled")).toBe(false);

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(seasonsRefetchCalls).toBe(1));
	});

	test("a failed episode index shows a retry under the picker instead of an unexplained empty select", async () => {
		episodesFailed = true;
		const view = renderDialog();

		expect(await view.findByText("Could not load episodes.")).toBeTruthy();
		expect(view.getByTestId("episode-select")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(episodesRefetchCalls).toBe(1));
	});

	test("a successful read lists the episodes and shows no error note", async () => {
		const view = renderDialog();

		expect(await view.findByText("S1 · E1 · Pilot")).toBeTruthy();
		expect(view.queryByText("Could not fetch seasons.")).toBeNull();
		expect(view.queryByText("Could not load episodes.")).toBeNull();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});
});
