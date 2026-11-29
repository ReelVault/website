import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import type { AddTitleHistoryEntry, SeasonWithEpisodes, TitleHistoryEntry, TitleHistoryQuery, TitleHistoryResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { translateByKey, translateError } from "@/utils/translate-error";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/** The title page only renders the server's counters, rows and order — it never computes them. */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");

interface HistoryResult {
	result: () => Promise<TitleHistoryResponse>;
}
const historyQueries: Array<TitleHistoryQuery | undefined> = [];
const addBodies: AddTitleHistoryEntry[] = [];
const deletedIds: string[] = [];
const toastErrors: Array<{ message: string; error: unknown }> = [];
let historyResult: HistoryResult["result"];
let addResult: () => Promise<{ success: true }>;
let deleteResult: () => Promise<{ success: true }>;
let currentSeasons: SeasonWithEpisodes[] = [];

const realClient = await import("@/client/client");
await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		metadata: withOverrides(realClient.reelvault.metadata, {
			getHistory: (metadataId: string, query?: TitleHistoryQuery) => {
				expect(metadataId).toBe("title-1");
				historyQueries.push(query);

				return historyResult();
			},
			addHistory: (metadataId: string, body: AddTitleHistoryEntry) => {
				expect(metadataId).toBe("title-1");
				addBodies.push(body);

				return addResult();
			},
			deleteHistory: (metadataId: string, historyId: string) => {
				expect(metadataId).toBe("title-1");
				deletedIds.push(historyId);

				return deleteResult();
			},
		}),
	}),
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useDetailsView: () => ({ data: { seasons: currentSeasons }, isPending: false, isError: false, error: null, refetch: () => undefined }),
}));

await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const react = await import("react");
let selectOnValueChange: ((value: string | null) => void) | undefined;

interface SelectProps {
	value: string;
	onValueChange: (value: string | null) => void;
	children: ReactNode;
}

function MockSelect({ value, onValueChange, children }: SelectProps) {
	selectOnValueChange = onValueChange;

	return react.createElement("div", { "data-testid": "episode-select", "data-value": value }, children);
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
	return react.createElement("button", { type: "button", onClick: () => selectOnValueChange?.(value) }, children);
}

await mock.module("@/components/ui/select", () => ({
	Select: MockSelect,
	SelectTrigger: MockSelectTrigger,
	SelectValue: MockSelectValue,
	SelectContent: MockSelectContent,
	SelectItem: MockSelectItem,
}));

interface ConfirmProps {
	trigger: ReactElement<{ onClick?: () => void }>;
	onConfirm: () => unknown;
	title: string;
	confirmLabel: string;
}

function MockConfirmAction({ trigger, onConfirm, title, confirmLabel }: ConfirmProps) {
	const [open, setOpen] = react.useState(false);

	return react.createElement(
		"div",
		null,
		react.cloneElement(trigger, { onClick: () => setOpen(true) }),
		open
			? react.createElement(
					"button",
					{
						type: "button",
						onClick: () => {
							setOpen(false);
							onConfirm();
						},
					},
					confirmLabel,
				)
			: null,
		open ? react.createElement("span", null, title) : null,
	);
}

await mock.module("@/components/confirm-action", () => ({ ConfirmAction: MockConfirmAction }));

const { DetailsHistory } = await import("@/pages/web/details/sections/details-history");

function entry(id: string, watchedAt: string, overrides: Partial<TitleHistoryEntry> = {}): TitleHistoryEntry {
	return {
		id,
		source: "history",
		watchedAt,
		position: null,
		duration: null,
		completed: true,
		season: null,
		episode: null,
		...overrides,
	};
}

function page(
	entries: TitleHistoryEntry[],
	hasMore: boolean,
	playCount: number,
	firstPlayedAt: string | null = null,
	lastPlayedAt: string | null = null,
	pageNumber = 1,
): TitleHistoryResponse {
	return {
		data: entries,
		page: pageNumber,
		limit: 20,
		total: playCount,
		totalPages: hasMore ? pageNumber + 1 : pageNumber,
		hasMore,
		playCount,
		firstPlayedAt,
		lastPlayedAt,
	};
}

function seasonWithEpisodes(): SeasonWithEpisodes {
	const createdAt = new Date("2026-01-01T00:00:00.000Z");
	const episode = (id: string, episodeNumber: number) => ({
		id,
		seasonId: "season-1",
		episodeNumber,
		absoluteNumber: null,
		episodeType: "regular" as const,
		title: `Episode ${episodeNumber}`,
		overview: null,
		airDate: null,
		imageId: null,
		stableKey: id,
		createdAt,
		updatedAt: createdAt,
		mediaFiles: [],
	});

	return {
		id: "season-1",
		metadataId: "title-1",
		seasonNumber: 1,
		name: null,
		overview: null,
		airDate: null,
		imageId: null,
		stableKey: "season-1",
		status: null,
		createdAt,
		updatedAt: createdAt,
		episodes: [episode("ep-1", 1), episode("ep-2", 2)],
	};
}

function renderHistory(isSeries = false) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	return render(
		<QueryClientProvider client={client}>
			<DetailsHistory metadataId="title-1" isSeries={isSeries} />
		</QueryClientProvider>,
	);
}

/** The header CTA and the empty-state CTA share a label; either one opens the dialog. */
function openAddDialog(view: ReturnType<typeof renderHistory>) {
	const [button] = view.getAllByRole("button", { name: m.web_title_history_add() });
	if (!button) throw new Error("Add a viewing button missing");
	fireEvent.click(button);
}

/** The header CTA and the dialog submit share a label; scope to the open dialog. */
function dialogSubmit(view: ReturnType<typeof renderHistory>) {
	return within(view.getByRole("dialog")).getByRole("button", { name: m.web_title_history_add() });
}

beforeEach(() => {
	historyQueries.length = 0;
	addBodies.length = 0;
	deletedIds.length = 0;
	toastErrors.length = 0;
	currentSeasons = [];
	selectOnValueChange = undefined;
	historyResult = () => Promise.resolve(page([], false, 0));
	addResult = () => Promise.resolve({ success: true });
	deleteResult = () => Promise.resolve({ success: true });
});

afterEach(() => {
	cleanup();
});

afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("title history section", () => {
	test("renders the server's counters and rows in the server's order", async () => {
		const rows = [
			entry("h2", "2026-03-02T10:00:00.000Z", { season: 1, episode: 2, source: "event", completed: false }),
			entry("h1", "2026-01-15T10:00:00.000Z", { season: 1, episode: 1 }),
		];
		historyResult = () => Promise.resolve(page(rows, false, 3, "2026-01-15T10:00:00.000Z", "2026-03-02T10:00:00.000Z"));

		const view = renderHistory(true);

		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_play_count({ count: 3 })));
		expect(view.container.textContent).toContain(m.web_title_history_first_played({ date: "Jan 15, 2026" }));
		expect(view.container.textContent).toContain(m.web_title_history_last_played({ date: "Mar 2, 2026" }));
		expect(Array.from(view.container.querySelectorAll("time"), (node) => node.getAttribute("datetime"))).toEqual([
			"2026-03-02T10:00:00.000Z",
			"2026-01-15T10:00:00.000Z",
		]);
		expect(view.container.textContent).toContain(m.user_history_season_episode({ season: 1, episode: 2 }));
		expect(view.container.textContent).toContain(m.web_title_history_source_event());
		expect(view.container.querySelectorAll("li")).toHaveLength(2);
		expect(historyQueries).toEqual([{ page: 1, limit: 20, includeEpisodes: true }]);
	});

	test("shows the add-viewing call to action when the server reports no viewings", async () => {
		const view = renderHistory();

		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_empty()));
		expect(view.getAllByRole("button", { name: m.web_title_history_add() })).toHaveLength(2);
		expect(view.container.textContent).toContain(m.web_title_history_play_count({ count: 0 }));
	});

	test("loads the next page from the server", async () => {
		historyResult = (() => {
			let calls = 0;

			return () => {
				calls += 1;
				if (calls === 1) return Promise.resolve(page([entry("h1", "2026-01-15T10:00:00.000Z")], true, 2));
				return Promise.resolve(page([entry("h2", "2026-02-15T10:00:00.000Z")], false, 2, null, null, 2));
			};
		})();

		const view = renderHistory();
		await waitFor(() => expect(view.container.querySelectorAll("li")).toHaveLength(1));

		fireEvent.click(view.getByRole("button", { name: m.web_title_history_load_more() }));

		await waitFor(() => expect(view.container.querySelectorAll("li")).toHaveLength(2));
		expect(historyQueries).toEqual([
			{ page: 1, limit: 20, includeEpisodes: true },
			{ page: 2, limit: 20, includeEpisodes: true },
		]);
	});

	test("adds a viewing with the chosen date and episode", async () => {
		currentSeasons = [seasonWithEpisodes()];

		const view = renderHistory(true);
		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_play_count({ count: 0 })));

		openAddDialog(view);
		const dateInput = await waitFor(() => view.getByLabelText(m.web_title_history_date()));
		fireEvent.change(dateInput, { target: { value: "2026-01-15" } });
		fireEvent.click(view.getByRole("button", { name: "S1 · E2 · Episode 2" }));
		fireEvent.click(dialogSubmit(view));

		await waitFor(() => expect(addBodies).toEqual([{ watchedAt: "2026-01-15", episodeId: "ep-2" }]));
		await waitFor(() => expect(historyQueries).toHaveLength(2));
	});

	test("omits the episode when the viewing covers the whole title", async () => {
		const view = renderHistory();
		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_empty()));

		openAddDialog(view);
		const dateInput = await waitFor(() => view.getByLabelText(m.web_title_history_date()));
		fireEvent.change(dateInput, { target: { value: "2026-01-15" } });
		fireEvent.click(dialogSubmit(view));

		await waitFor(() => expect(addBodies).toEqual([{ watchedAt: "2026-01-15" }]));
	});

	test("refuses a future date before calling the server", async () => {
		const view = renderHistory();
		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_empty()));

		openAddDialog(view);
		const dateInput = await waitFor(() => view.getByLabelText(m.web_title_history_date()));
		fireEvent.change(dateInput, { target: { value: "2099-01-15" } });
		fireEvent.click(dialogSubmit(view));

		await waitFor(() => expect(view.getByRole("dialog").textContent).toContain(m.web_title_history_invalid_date()));
		expect(dateInput.getAttribute("aria-invalid")).toBe("true");
		expect(addBodies).toEqual([]);
	});

	test("removes a viewing only after confirmation", async () => {
		historyResult = () => Promise.resolve(page([entry("h1", "2026-01-15T10:00:00.000Z")], false, 1, "2026-01-15T10:00:00.000Z"));

		const view = renderHistory();
		await waitFor(() => expect(view.container.querySelectorAll("li")).toHaveLength(1));

		fireEvent.click(view.getByRole("button", { name: m.web_title_history_remove_named({ date: "Jan 15, 2026" }) }));
		expect(deletedIds).toEqual([]);

		fireEvent.click(view.getByRole("button", { name: m.web_title_history_remove() }));
		await waitFor(() => expect(deletedIds).toEqual(["h1"]));
	});

	test("does not offer removal for playback-only rows", async () => {
		historyResult = () => Promise.resolve(page([entry("ev1", "2026-01-15T10:00:00.000Z", { source: "event" })], false, 1));

		const view = renderHistory();
		await waitFor(() => expect(view.container.querySelectorAll("li")).toHaveLength(1));

		expect(view.queryByRole("button", { name: m.web_title_history_remove() })).toBeNull();
	});

	test("shows a translated error toast when the server rejects an add", async () => {
		const failure = Object.assign(new Error("bad date"), { code: "history.entry.invalid_date" });
		addResult = () => Promise.reject(failure);

		const view = renderHistory();
		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_empty()));
		openAddDialog(view);
		const dateInput = await waitFor(() => view.getByLabelText(m.web_title_history_date()));
		fireEvent.change(dateInput, { target: { value: "2026-01-15" } });
		fireEvent.click(dialogSubmit(view));

		await waitFor(() => expect(toastErrors).toHaveLength(1));
		expect(toastErrors[0]?.message).toBe(m.web_title_history_add_failed());
		expect(toastErrors[0]?.error).toBe(failure);
		expect(translateError(failure, m.common_network_error())).toBe(m.history_entry_invalid_date());
	});

	test("translates every title-history server error code", () => {
		expect(translateByKey("history.entry.invalid_date")).toBe(m.history_entry_invalid_date());
		expect(translateByKey("history.entry.future_date")).toBe(m.history_entry_future_date());
		expect(translateByKey("history.entry.media_mismatch")).toBe(m.history_entry_media_mismatch());
		expect(translateByKey("history.entry.episode_mismatch")).toBe(m.history_entry_episode_mismatch());
	});

	test("updates the history list and title state after a successful add", async () => {
		const view = renderHistory();
		await waitFor(() => expect(view.container.textContent).toContain(m.web_title_history_empty()));

		openAddDialog(view);
		const dateInput = await waitFor(() => view.getByLabelText(m.web_title_history_date()));
		fireEvent.change(dateInput, { target: { value: "2026-01-15" } });
		act(() => {
			fireEvent.click(dialogSubmit(view));
		});

		await waitFor(() =>
			expect(historyQueries).toEqual([
				{ page: 1, limit: 20, includeEpisodes: true },
				{ page: 1, limit: 20, includeEpisodes: true },
			]),
		);
		await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
	});
});
