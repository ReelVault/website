import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import type { Announcement } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { toast } from "@/utils/toast-facade";
import { translateByKey } from "@/utils/translate-error";

/** The admin editor sends SDK-typed payloads and shows translated server error codes. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { AnnouncementEditor } = await import("@/pages/admin/settings/components/announcement-editor");

const originalFetch = globalThis.fetch;
// Toasts are side effects here; the assertions are on requests and inline errors.
spyOn(toast, "success").mockImplementation(() => undefined);
spyOn(toast, "error").mockImplementation(() => undefined);

const INVALID_LINK_MESSAGE = "Enter an http(s) URL or a path starting with /.";

const stored: Announcement = {
	id: "announcement-1",
	title: "Existing title",
	message: "Existing message",
	level: "info",
	active: false,
	updatedAt: "2026-11-29T00:00:00.000Z",
};

let existing: Announcement | null = null;
let writeStatus = 200;
let writeBody: unknown = stored;
let requests: Array<{ method: string; body?: string }> = [];

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

globalThis.fetch = mock((_input: string | URL | Request, init?: RequestInit) => {
	const method = init?.method ?? "GET";
	requests.push({ method, body: typeof init?.body === "string" ? init.body : undefined });

	return Promise.resolve(method === "GET" ? jsonResponse(existing) : jsonResponse(writeBody, writeStatus));
}) as unknown as typeof fetch;

function renderEditor() {
	return render(
		<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
			<AnnouncementEditor />
		</QueryClientProvider>,
	);
}

async function waitForEditor(view: ReturnType<typeof renderEditor>) {
	await waitFor(() => expect(view.getByLabelText("Title")).not.toBeNull());
	// The async GET must settle before edits: loading also re-seeds the form.
	await waitFor(() => expect(view.container.querySelector('[aria-busy="true"]')).toBeNull());
}

function fillValidForm(view: ReturnType<typeof renderEditor>) {
	fireEvent.change(view.getByLabelText("Title"), { target: { value: "Maintenance window" } });
	fireEvent.change(view.getByLabelText("Message"), { target: { value: "The server will restart soon." } });
}

beforeEach(() => {
	existing = null;
	writeStatus = 200;
	writeBody = stored;
	requests = [];
});

afterEach(() => {
	cleanup();
});

afterAll(() => {
	globalThis.fetch = originalFetch;
	cleanup();
});
registerDomSuite();

describe("AnnouncementEditor", () => {
	test("creates an announcement through the upsert with SDK-shaped payload fields", async () => {
		const view = renderEditor();
		await waitForEditor(view);
		fillValidForm(view);
		fireEvent.change(view.getByLabelText("Link (optional)"), { target: { value: "https://example.com/status" } });
		fireEvent.click(view.getByRole("button", { name: "Save announcement" }));

		// The server's announcement write is one PUT upsert: it creates when none exists.
		await waitFor(() => expect(requests.some(({ method }) => method === "PUT")).toBe(true));
		const put = requests.find(({ method }) => method === "PUT");
		expect(JSON.parse(put?.body ?? "{}")).toEqual({
			title: "Maintenance window",
			message: "The server will restart soon.",
			link: "https://example.com/status",
			level: "info",
			active: false,
		});
	});

	test("updates an existing announcement, including its active flag", async () => {
		existing = stored;
		const view = renderEditor();
		await waitForEditor(view);
		await waitFor(() => expect(view.getByLabelText("Title")).toHaveProperty("value", "Existing title"));

		fireEvent.change(view.getByLabelText("Title"), { target: { value: "Updated title" } });
		fireEvent.click(view.getByRole("switch", { name: "Show this announcement" }));
		fireEvent.click(view.getByRole("button", { name: "Save announcement" }));

		await waitFor(() => expect(requests.some(({ method }) => method === "PUT")).toBe(true));
		const put = requests.find(({ method }) => method === "PUT");
		expect(JSON.parse(put?.body ?? "{}")).toEqual({
			title: "Updated title",
			message: "Existing message",
			link: null,
			level: "info",
			active: true,
		});
	});

	test("accepts a root-relative link and sends it unchanged", async () => {
		const view = renderEditor();
		await waitForEditor(view);
		fillValidForm(view);
		fireEvent.change(view.getByLabelText("Link (optional)"), { target: { value: "/admin/settings?tab=announcement" } });
		fireEvent.click(view.getByRole("button", { name: "Save announcement" }));

		await waitFor(() => expect(requests.some(({ method }) => method === "PUT")).toBe(true));
		const put = requests.find(({ method }) => method === "PUT");
		expect(JSON.parse(put?.body ?? "{}")).toHaveProperty("link", "/admin/settings?tab=announcement");
	});

	test("rejects unsafe and non-root-relative links before sending a request", async () => {
		for (const link of [
			["javascript", "alert(1)"].join(":"),
			"data:text/html,<script>alert(1)</script>",
			"//evil.example/path",
			["/", "\\evil.example"].join(""),
			"   ",
		]) {
			requests = [];
			const view = renderEditor();
			await waitForEditor(view);
			fillValidForm(view);
			fireEvent.change(view.getByLabelText("Link (optional)"), { target: { value: link } });
			fireEvent.click(view.getByRole("button", { name: "Save announcement" }));

			await waitFor(() => expect(view.getByText(INVALID_LINK_MESSAGE)).not.toBeNull());
			expect(requests.some(({ method }) => method === "POST" || method === "PUT")).toBe(false);
			cleanup();
		}
	});

	test("shows the translated server message for announcement.invalid_link", async () => {
		writeStatus = 400;
		writeBody = { code: "announcement.invalid_link" };

		const view = renderEditor();
		await waitForEditor(view);
		fillValidForm(view);
		fireEvent.click(view.getByRole("button", { name: "Save announcement" }));

		await waitFor(() => expect(view.getByText(INVALID_LINK_MESSAGE)).not.toBeNull());
	});

	test("a corrected field clears its error without resubmitting, and the error is described by the control", async () => {
		const view = renderEditor();
		await waitForEditor(view);
		const title = view.getByLabelText("Title") as HTMLInputElement;

		fireEvent.click(view.getByRole("button", { name: "Save announcement" }));
		await waitFor(() => expect(view.getByText("Enter a title.")).toBeTruthy());
		expect(title.getAttribute("aria-invalid")).toBe("true");
		const describedBy = title.getAttribute("aria-describedby");
		expect(describedBy).toBeTruthy();
		expect(document.getElementById(describedBy ?? "")?.textContent).toBe("Enter a title.");

		fireEvent.change(title, { target: { value: "Now valid" } });
		expect(view.queryByText("Enter a title.")).toBeNull();
		expect(title.getAttribute("aria-invalid")).toBe("false");
		expect(requests.some(({ method }) => method === "PUT")).toBe(false);
	});

	test("both announcement validation codes are in the translation catalog", () => {
		expect(translateByKey("announcement.invalid_link")).toBe(INVALID_LINK_MESSAGE);
		expect(translateByKey("announcement.invalid_level")).toBe("Invalid announcement level.");
	});
});
