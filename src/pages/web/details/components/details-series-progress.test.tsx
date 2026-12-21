import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { SeriesProgress } from "@reelvault/sdk/client";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The details banner renders only server facts: counts, percent, next and last-watched rows. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());
overwriteGetLocale(() => "en");

let data: SeriesProgress | undefined;
let pending = false;
let failed = false;
let refetches = 0;

function TestLink({
	children,
	params,
	search,
	...props
}: {
	children?: ReactNode;
	params?: unknown;
	search?: unknown;
} & Record<string, unknown>) {
	const label = props["aria-label"];

	return (
		<a
			href="/"
			data-params={JSON.stringify(params)}
			data-search={JSON.stringify(search)}
			aria-label={typeof label === "string" ? label : undefined}
		>
			{children}
		</a>
	);
}
function TestProgress({ value, ...props }: { value?: number } & Record<string, unknown>) {
	const label = props["aria-label"];

	return <div role="progressbar" aria-valuenow={value} aria-label={typeof label === "string" ? label : undefined} />;
}

await mock.module("@tanstack/react-router", () => ({ Link: TestLink }));
await mock.module("@/components/ui/progress", () => ({ Progress: TestProgress }));
await mock.module("@/client/hooks/use-episode-navigation", () => ({
	useSeriesProgress: () => {
		if (pending) {
			return {
				data: undefined,
				isPending: true,
				isError: false,
				error: null,
				refetch: () => undefined,
			};
		}

		if (failed) {
			return {
				data,
				isPending: false,
				isError: true,
				error: new Error("boom"),
				refetch: () => {
					refetches += 1;

					return undefined;
				},
			};
		}

		return {
			data,
			isPending: false,
			isError: false,
			error: null,
			refetch: () => undefined,
		};
	},
}));

const TRY_AGAIN_LINK = /try again/i;
const REFRESH_FAILED_TEXT = /could not refresh/i;

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { DetailsSeriesProgress } = await import("@/pages/web/details/components/details-series-progress");

const EPISODE = (id: string, number: number, resume: number | null, available = true) => ({
	episodeId: id,
	mediaFileId: available ? `file-${id}` : null,
	title: `Episode ${number}`,
	seasonNumber: 1,
	episodeNumber: number,
	available,
	resumePositionSeconds: resume,
});

afterEach(() => {
	cleanup();
	data = undefined;
	pending = false;
	failed = false;
	refetches = 0;
});

describe("details series progress", () => {
	test("renders the server progress bar and watched/total/percent literals", () => {
		data = {
			metadataId: "show-1",
			watched: 3,
			total: 12,
			percent: 25,
			nextEpisode: EPISODE("e-4", 4, 45),
			lastWatchedEpisode: EPISODE("e-3", 3, null),
		};

		const { getByRole, getByText } = render(<DetailsSeriesProgress metadataId="show-1" />);
		const resumeLink = getByRole("link", { name: "Play from here" });

		expect(getByText("3 / 12 episodes watched · 25%")).toBeTruthy();
		expect(getByRole("progressbar").getAttribute("aria-valuenow")).toBe("25");
		expect(getByText("Up next")).toBeTruthy();
		expect(getByText("S1:E4 - Episode 4")).toBeTruthy();
		expect(getByText("Play from here")).toBeTruthy();
		expect(getByText("Last watched: S1:E3 - Episode 3")).toBeTruthy();
		expect(JSON.parse(resumeLink.getAttribute("data-params") ?? "null")).toEqual({ id: "file-e-4" });
		expect(JSON.parse(resumeLink.getAttribute("data-search") ?? "null")).toEqual({ resume: 45 });
	});

	test("shows the caught-up empty state when the server has no next episode", () => {
		data = {
			metadataId: "show-1",
			watched: 12,
			total: 12,
			percent: 100,
			nextEpisode: null,
			lastWatchedEpisode: EPISODE("e-12", 12, null),
		};

		const { getByTestId, queryByText } = render(<DetailsSeriesProgress metadataId="show-1" />);

		expect(getByTestId("series-progress-caught-up").textContent).toBe("You're all caught up");
		expect(queryByText("Play from here")).toBeNull();
	});

	test("shows the not-started and no-episodes states from the server", () => {
		data = { metadataId: "show-1", watched: 0, total: 6, percent: 0, nextEpisode: EPISODE("e-1", 1, null), lastWatchedEpisode: null };

		const { getByText, unmount } = render(<DetailsSeriesProgress metadataId="show-1" />);
		expect(getByText("No episodes watched yet")).toBeTruthy();
		unmount();

		data = { metadataId: "show-2", watched: 0, total: 0, percent: 0, nextEpisode: null, lastWatchedEpisode: null };
		const { getByTestId } = render(<DetailsSeriesProgress metadataId="show-2" />);
		expect(getByTestId("series-progress-empty").textContent).toBe("No episodes to track yet");
	});

	test("a pending progress query renders a skeleton instead of vanishing", () => {
		pending = true;

		const { container, getByRole, queryByText } = render(<DetailsSeriesProgress metadataId="show-1" />);

		expect(getByRole("status")).toBeTruthy();
		expect(container.querySelector('[data-slot="skeleton"]')).toBeTruthy();
		expect(queryByText("Could not fetch series progress.")).toBeNull();
	});

	test("a failed progress query renders the error state with retry instead of vanishing", () => {
		failed = true;

		const { getByRole, getByText, queryByRole } = render(<DetailsSeriesProgress metadataId="show-1" />);

		expect(getByText("Could not fetch series progress.")).toBeTruthy();
		expect(queryByRole("progressbar")).toBeNull();

		fireEvent.click(getByRole("button", { name: TRY_AGAIN_LINK }));
		expect(refetches).toBe(1);
	});

	test("a failed refetch keeps the progress under a refresh note with retry", () => {
		data = {
			metadataId: "show-1",
			watched: 3,
			total: 12,
			percent: 25,
			nextEpisode: EPISODE("e-4", 4, 45),
			lastWatchedEpisode: EPISODE("e-3", 3, null),
		};
		failed = true;

		const { getByRole, getByText, queryByRole, queryByText } = render(<DetailsSeriesProgress metadataId="show-1" />);

		expect(getByText("3 / 12 episodes watched · 25%")).toBeTruthy();
		expect(getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
		expect(queryByText("Could not fetch series progress.")).toBeNull();
		expect(queryByRole("alert")).toBeNull();

		fireEvent.click(getByRole("button", { name: TRY_AGAIN_LINK }));
		expect(refetches).toBe(1);
	});

	test("does not offer resume for an unavailable next episode", () => {
		data = {
			metadataId: "show-1",
			watched: 1,
			total: 6,
			percent: 16,
			nextEpisode: EPISODE("e-2", 2, null, false),
			lastWatchedEpisode: null,
		};

		const { getByRole } = render(<DetailsSeriesProgress metadataId="show-1" />);

		expect(getByRole("button", { name: "Play from here" }).hasAttribute("disabled")).toBe(true);
	});
});
