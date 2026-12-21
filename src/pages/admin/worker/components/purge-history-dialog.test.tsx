import { afterEach, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The purge warning marks the words that are kept in bold with the markup syntax. The dialog renders that
 * markup; a value passed in as a function instead of markup used to show the function's source text.
 * A running purge must not be dismissible from the header close button.
 */

ensureDom();

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");

let purgePending = true;

await mock.module("@/client/hooks/use-admin-jobs", () => ({
	usePurgeWorkerHistory: () => ({ isPending: purgePending, mutateAsync: () => Promise.resolve(undefined) }),
	useWorkerHistoryPurgePreview: () => ({ data: undefined }),
}));

const { PurgeHistoryDialog } = await import("./purge-history-dialog");

afterEach(() => {
	cleanup();
	purgePending = true;
});

registerDomSuite(() => {
	mock.restore();
});

const textOf = (parts: ReadonlyArray<{ type: string; value?: string }>) =>
	parts
		.filter((part) => part.type === "text")
		.map((part) => part.value ?? "")
		.join("");

/** Base UI mounts the portal a tick after render; wait for the dialog before querying inside it. */
async function dialog(view: ReturnType<typeof render>) {
	await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).not.toBeNull());

	return within(view.baseElement);
}

describe("purge history warning", () => {
	test("the English warning marks the kept words as strong markup and shows no function source", () => {
		overwriteGetLocale(() => "en");
		const parts = m.admin_worker_purge_irreversible_warning.parts({});

		expect(parts.some((part) => part.type === "markup-start" && part.name === "strong")).toBe(true);
		expect(parts.some((part) => part.type === "markup-end" && part.name === "strong")).toBe(true);
		expect(textOf(parts)).toContain("will not be");
		expect(textOf(parts)).not.toContain("function");
	});

	test("the Polish warning marks the kept words as strong markup too", () => {
		overwriteGetLocale(() => "pl");
		const parts = m.admin_worker_purge_irreversible_warning.parts({});

		expect(parts.some((part) => part.type === "markup-start" && part.name === "strong")).toBe(true);
		expect(parts.some((part) => part.type === "markup-end" && part.name === "strong")).toBe(true);
		expect(textOf(parts)).toContain("nie zostaną");
		overwriteGetLocale(() => "en");
	});
});

describe("PurgeHistoryDialog field labels", () => {
	test("each select is named by its visible field label", async () => {
		overwriteGetLocale(() => "en");
		const view = render(<PurgeHistoryDialog isOpen onClose={() => undefined} />);
		const scope = await dialog(view);

		expect(scope.getByRole("combobox", { name: m.admin_worker_record_type() })).toBeTruthy();
		expect(scope.getByRole("combobox", { name: m.admin_worker_record_age() })).toBeTruthy();
	});
});

describe("PurgeHistoryDialog pending guard", () => {
	test("the close button does not dismiss the dialog while a purge is pending", async () => {
		overwriteGetLocale(() => "en");
		const onClose = mock(() => undefined);
		const view = render(<PurgeHistoryDialog isOpen onClose={onClose} />);
		const scope = await dialog(view);

		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));

		expect(onClose).not.toHaveBeenCalled();

		purgePending = false;
		view.rerender(<PurgeHistoryDialog isOpen onClose={onClose} />);
		fireEvent.click(scope.getByRole("button", { name: m.common_close() }));

		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
