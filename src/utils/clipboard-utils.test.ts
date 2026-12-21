import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { copyToClipboard } from "@/utils/clipboard-utils";
import { toast } from "@/utils/toast-facade";

/**
 * The server is supported over plain-HTTP LAN origins (`http://<ip>:3030`),
 * where `navigator.clipboard` is undefined. Copying must still work there via
 * the textarea fallback, and must keep reporting failure honestly when no
 * copy path succeeds.
 */

ensureDom();
overwriteGetLocale(() => "en");

const successToast = spyOn(toast, "success").mockImplementation(() => null);
const errorToast = spyOn(toast, "error").mockImplementation(() => null);

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");

/** Textarea value observed at the moment `execCommand("copy")` runs, or null when no textarea was mounted. */
let fallbackValue: string | null = null;
let fallbackResult = true;

function installClipboardApi(writeText: (text: string) => Promise<void>): void {
	Object.defineProperty(navigator, "clipboard", { configurable: true, writable: true, value: { writeText } });
}

function removeClipboardApi(): void {
	Object.defineProperty(navigator, "clipboard", { configurable: true, writable: true, value: undefined });
}

function installExecCommand(): void {
	Object.defineProperty(document, "execCommand", {
		configurable: true,
		writable: true,
		value: (_command: string) => {
			fallbackValue = document.querySelector("textarea")?.value ?? null;

			return fallbackResult;
		},
	});
}

beforeEach(() => {
	mock.clearAllMocks();
	fallbackValue = null;
	fallbackResult = true;
	installExecCommand();
});

afterEach(() => {
	Reflect.deleteProperty(document, "execCommand");
});

afterAll(() => {
	mock.restore();
	if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
	unregisterDom();
});

describe("copyToClipboard", () => {
	test("uses the Clipboard API in a secure context and reports success", async () => {
		const writeText = mock((_text: string) => Promise.resolve());
		installClipboardApi(writeText);

		expect(await copyToClipboard("hello", "Greeting")).toBe(true);
		expect(writeText).toHaveBeenCalledWith("hello");
		expect(successToast).toHaveBeenCalledWith("Copied Greeting");
		expect(errorToast).not.toHaveBeenCalled();
		expect(fallbackValue).toBeNull();
	});

	test("falls back to a temporary textarea when the Clipboard API is unavailable (plain-HTTP LAN)", async () => {
		removeClipboardApi();

		expect(await copyToClipboard("http://192.0.2.10:3030/title/1", "Link")).toBe(true);
		expect(fallbackValue).toBe("http://192.0.2.10:3030/title/1");
		expect(successToast).toHaveBeenCalledWith("Copied Link");
		expect(errorToast).not.toHaveBeenCalled();
		// The temporary textarea is removed again after the copy.
		expect(document.querySelector("textarea")).toBeNull();
	});

	test("falls back to the textarea when the Clipboard API rejects", async () => {
		installClipboardApi(() => Promise.reject(new Error("denied")));

		expect(await copyToClipboard("payload", "Data")).toBe(true);
		expect(fallbackValue).toBe("payload");
		expect(successToast).toHaveBeenCalledWith("Copied Data");
		expect(errorToast).not.toHaveBeenCalled();
	});

	test("the fallback restores focus and selection around the temporary textarea", async () => {
		removeClipboardApi();
		const button = document.createElement("button");
		button.textContent = "Copy target";
		document.body.appendChild(button);
		button.focus();
		const selection = document.getSelection();
		const range = document.createRange();
		range.selectNodeContents(button);
		selection?.removeAllRanges();
		selection?.addRange(range);
		expect(document.activeElement).toBe(button);

		expect(await copyToClipboard("payload", "Data")).toBe(true);

		// Focus and selection return to the element the user was on, not <body>.
		expect(document.activeElement).toBe(button);
		expect(document.getSelection()?.getRangeAt(0).toString()).toBe("Copy target");
		button.remove();
	});

	test("reports failure honestly when neither the Clipboard API nor the fallback copies", async () => {
		removeClipboardApi();
		fallbackResult = false;

		expect(await copyToClipboard("payload", "Data")).toBe(false);
		expect(errorToast).toHaveBeenCalledWith("Could not copy Data");
		expect(successToast).not.toHaveBeenCalled();
		expect(document.querySelector("textarea")).toBeNull();
	});
});
