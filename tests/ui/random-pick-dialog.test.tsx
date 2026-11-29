import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import type { DiscoverPick } from "@/client/discover-api";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The preview is confirmed before play/open; the 404 no-candidates code has its own message. */
ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");

const navigate = mock((_options: unknown) => Promise.resolve());
await mock.module("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

const pick: DiscoverPick = {
	id: "ep-1",
	type: "episode",
	title: "Premiere",
	subtitle: "Serial",
	imagePath: "/v1/images/poster-1",
	year: 2026,
	airDate: "2026-12-20",
	seasonNumber: 2,
	episodeNumber: 5,
	absoluteNumber: null,
	available: true,
	reason: "unwatched",
	source: "library",
};

let state: {
	data: DiscoverPick | undefined;
	error: Error | null;
	isPending: boolean;
	reroll: () => void;
};
let target: { detailsId?: string; playableId?: string; isLoading: boolean };
const reroll = mock(() => undefined);

await mock.module("@/client/hooks/use-random-pick", () => ({ useRandomPick: () => state }));
await mock.module("@/client/hooks/use-discover-card-target", () => ({ useDiscoverCardTarget: () => target }));

const { RandomPickDialog } = await import("@/components/random-pick/random-pick-dialog");

beforeAll(() => {
	state = { data: pick, error: null, isPending: false, reroll };
	target = { detailsId: "show-1", playableId: "file-1", isLoading: false };
});

afterEach(() => {
	cleanup();
	navigate.mockClear();
	reroll.mockClear();
	state = { data: pick, error: null, isPending: false, reroll };
	target = { detailsId: "show-1", playableId: "file-1", isLoading: false };
});

afterAll(() => {
	unregisterDom();
});

function renderDialog(onClose = mock(() => undefined)) {
	return { view: render(<RandomPickDialog request={{ unwatched: true }} onClose={onClose} />), onClose };
}

describe("random pick preview", () => {
	test("shows the server's card fields, then plays the resolved file", async () => {
		const { view, onClose } = renderDialog();
		const body = view.baseElement;
		await waitFor(() => expect(within(body).getByText("Premiere")).not.toBeNull());

		expect(within(body).getByText("Serial")).not.toBeNull();
		expect(within(body).getByText("Episodes")).not.toBeNull();
		expect(within(body).getByText("S2 E5")).not.toBeNull();
		expect(within(body).getByText("Unwatched pick")).not.toBeNull();
		expect(within(body).getByText("From your libraries")).not.toBeNull();
		expect(body.querySelector('img[src*="poster-1"]')).not.toBeNull();

		fireEvent.click(within(body).getByRole("button", { name: "Play" }));
		expect(onClose).toHaveBeenCalled();
		expect(navigate).toHaveBeenCalledWith({ to: "/player/$id", params: { id: "file-1" } });
	});

	test("Open goes to the title and Cancel only dismisses the preview", async () => {
		const { view, onClose } = renderDialog();
		const body = view.baseElement;
		await waitFor(() => expect(within(body).getByText("Premiere")).not.toBeNull());

		fireEvent.click(within(body).getByRole("button", { name: "Open details" }));
		expect(navigate).toHaveBeenCalledWith({ to: "/details/$id", params: { id: "show-1" } });

		navigate.mockClear();
		fireEvent.click(within(body).getByRole("button", { name: "Cancel" }));
		expect(onClose).toHaveBeenCalled();
		expect(navigate).not.toHaveBeenCalled();

		fireEvent.click(within(body).getByRole("button", { name: "Pick another" }));
		expect(reroll).toHaveBeenCalled();
	});

	test("no candidates shows the explicit server message and disables play", async () => {
		state = {
			data: undefined,
			error: new ReelVaultError(404, "Not Found", { code: "discover.random.no_candidates" }, "http://localhost/v1/discover/random"),
			isPending: false,
			reroll,
		};
		target = { isLoading: false };
		const { view } = renderDialog();
		const body = view.baseElement;

		await waitFor(() => expect(within(body).getByText("No unwatched titles are available to pick. Try different filters.")).not.toBeNull());
		expect(within(body).getByRole("button", { name: "Play" }).hasAttribute("disabled")).toBe(true);
	});
});
