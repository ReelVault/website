import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { localLibrariesApi } from "@/client/local-libraries-api";
import { libraryTypeLabel } from "@/pages/admin/libraries/components/library-card-utils";
import { LibraryTypeSelector } from "@/pages/admin/libraries/components/library-type-selector";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Local videos use the local API schema; movies and TV keep their existing labels and payloads. */

ensureDom();
overwriteGetLocale(() => "en");

const originalFetch = globalThis.fetch;
const LOCAL_NOTE = /Titles come from folder and file names/;
const requests: Array<{ method: string; body: string }> = [];

globalThis.fetch = mock((_input: string | URL | Request, init?: RequestInit) => {
	requests.push({ method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : "" });

	return Promise.resolve(
		new Response(JSON.stringify({ id: "lib-1", name: "Home videos", type: "local_videos", paths: [] }), {
			status: 200,
			headers: { "content-type": "application/json" },
		}),
	);
}) as unknown as typeof fetch;

beforeEach(() => {
	requests.length = 0;
});

afterAll(() => {
	globalThis.fetch = originalFetch;
	unregisterDom();
});

describe("local videos libraries", () => {
	test("create sends type=local_videos in the server's create payload", async () => {
		const created = await localLibrariesApi.create({
			name: "Home videos",
			type: "local_videos",
			paths: [{ path: "/media/home" }],
		});

		expect(created.type).toBe("local_videos");
		expect(requests).toHaveLength(1);
		expect(requests[0]?.method).toBe("POST");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
			name: "Home videos",
			type: "local_videos",
			paths: [{ path: "/media/home" }],
		});
	});

	test("update sends the widened type while leaving other library fields intact", async () => {
		await localLibrariesApi.update("lib-1", { name: "Personal videos", type: "local_videos" });

		expect(requests[0]?.method).toBe("PATCH");
		expect(JSON.parse(requests[0]?.body ?? "")).toEqual({ name: "Personal videos", type: "local_videos" });
	});

	test("the selector offers local videos with its explanatory note", () => {
		const view = render(<LibraryTypeSelector value="local_videos" onChange={() => undefined} />);

		expect(view.getByText("Local videos")).not.toBeNull();
		expect(view.getByText(LOCAL_NOTE)).not.toBeNull();
		expect(view.getByText("Selected")).not.toBeNull();
	});

	test("movies and TV labels are unchanged beside the new local label", () => {
		expect(libraryTypeLabel("movies")).toBe("Movies");
		expect(libraryTypeLabel("tv_shows")).toBe("Series");
		expect(libraryTypeLabel("local_videos")).toBe("Local videos");
	});
});
