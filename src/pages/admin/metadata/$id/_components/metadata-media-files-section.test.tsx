import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { mediaKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource, mockRouter } from "@/test-utils/test-harness";

/**
 * The linked-files section of the metadata editor: a failed refetch keeps the
 * cached file rows; the error state appears only without cached data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, render, waitFor } = await import("@testing-library/react");

await mockRouter();

let filesFail = false;

const FILE = {
	id: "file-1",
	fileName: "movie.mkv",
	formatName: "MKV",
	qualityTag: "1080p",
	duration: 5400,
	size: 1_500_000_000,
	isDefault: true,
	source: null,
	filePath: "/media/movie.mkv",
};

await mockClientResource({
	media: {
		getAll: () => (filesFail ? Promise.reject(new Error("offline")) : Promise.resolve({ data: [FILE], total: 1 })),
	},
});

const { MetadataMediaFilesSection } = await import("@/pages/admin/metadata/$id/_components/metadata-media-files-section");

afterEach(() => {
	filesFail = false;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

function renderSection(client: QueryClient) {
	return render(
		<QueryClientProvider client={client}>
			<MetadataMediaFilesSection metadataId="meta-1" />
		</QueryClientProvider>,
	);
}

describe("metadata media files section", () => {
	test("a failed refetch with cached files keeps the rows", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderSection(client);

		await waitFor(() => expect(view.getByText("movie.mkv")).toBeTruthy());

		filesFail = true;
		await act(async () => {
			await client.invalidateQueries({ queryKey: mediaKeys.adminByMetadata("meta-1") });
		});

		expect(view.getByText("movie.mkv")).toBeTruthy();
		expect(view.queryByText("Could not fetch the related files.")).toBeNull();
	});

	test("a failed first read shows the error state", async () => {
		filesFail = true;
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const view = renderSection(client);

		await waitFor(() => expect(view.getByText("Could not fetch the related files.")).toBeTruthy());
		expect(view.queryByText("movie.mkv")).toBeNull();
	});
});
