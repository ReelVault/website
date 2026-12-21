import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The dialog explains the reason the Discover response sent; it invents no score or reset action. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, waitFor, within } = await import("@testing-library/react");
const { RecommendationReasonDialog } = await import("@/pages/web/discovery/components/recommendation-reason-dialog");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("why this recommendation dialog", () => {
	test("shows the server's seed reason with an accessible title and description", async () => {
		const view = render(
			<RecommendationReasonDialog
				title="Arrival"
				open
				onOpenChange={mock(() => undefined)}
				reason={{ metadataId: "m1", kind: "seed", label: "Arrival", seedId: "m0" }}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());
		expect(within(view.baseElement).getByText("Because you watched Arrival")).not.toBeNull();
		expect(within(view.baseElement).getByText("Why this recommendation?")).not.toBeNull();
		expect(within(view.baseElement).getByText("Why Arrival was picked for you")).not.toBeNull();
		expect(within(view.baseElement).queryByRole("link")).toBeNull();
	});

	test("shows the provider's job label from a credit reason", async () => {
		const view = render(
			<RecommendationReasonDialog
				title="Inception"
				open
				onOpenChange={mock(() => undefined)}
				reason={{ metadataId: "m2", kind: "credit", label: "Christopher Nolan", role: "Director" }}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByText("Director: Christopher Nolan")).not.toBeNull());
	});

	test("renders no reason sentence when the server sent none for the title", async () => {
		const view = render(<RecommendationReasonDialog title="Unknown" open onOpenChange={mock(() => undefined)} reason={undefined} />);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());
		expect(within(view.baseElement).queryByText("Matches your taste")).toBeNull();
	});
});
