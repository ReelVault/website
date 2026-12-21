import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const NO_METADATA = /No metadata/;

let variant: "error" | "empty" = "error";
let refetches = 0;

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadata: () => ({
		data: undefined,
		isLoading: false,
		isError: variant === "error",
		error: variant === "error" ? new Error("metadata read failed") : null,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { MediaFileMetadataCard } = await import("@/pages/admin/media/$id/_components/media-file-metadata-card");

const fileData = {
	metadataId: "metadata-1",
	episodeId: null,
	library: { type: "movies" },
};

afterEach(() => {
	cleanup();
	variant = "error";
	refetches = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("media file metadata card", () => {
	test("a failed read shows a retryable error instead of claiming there is no metadata", () => {
		const view = render(<MediaFileMetadataCard file={fileData as never} onOpenReassign={() => undefined} />);

		expect(view.queryByText(NO_METADATA)).toBeNull();
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("a successful read without metadata still offers the assignment", () => {
		variant = "empty";
		const view = render(<MediaFileMetadataCard file={fileData as never} onOpenReassign={() => undefined} />);

		expect(view.getByText(NO_METADATA)).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});
});
