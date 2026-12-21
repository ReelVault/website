import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { AppErrorState } from "./app-states";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { toast } = await import("@/utils/toast-facade");

afterEach(cleanup);
registerDomSuite();

const REQUEST_ID_TEXT = /Request ID:/;

describe("AppErrorState diagnostics", () => {
	test("shows the server request id and copies a diagnostics summary for a server error", () => {
		const writeText = mock((_text: string) => Promise.resolve());
		Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
		const success = spyOn(toast, "success").mockImplementation(() => undefined);
		const error = new ReelVaultError(500, "Internal Server Error", { code: "internal" }, "/v1/media", "req-abc", { method: "GET" });

		const view = render(<AppErrorState title="Failed" error={error} />);

		expect(view.getByText("Request ID: req-abc")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Copy diagnostics" }));
		expect(writeText).toHaveBeenCalledTimes(1);
		expect(writeText.mock.calls[0]?.[0]).toContain("requestId=req-abc");
		expect(writeText.mock.calls[0]?.[0]).toContain("status=500");
		success.mockRestore();
	});

	test("a plain error without a request id shows no diagnostics row", () => {
		const view = render(<AppErrorState title="Failed" error={new Error("offline")} />);

		expect(view.queryByText(REQUEST_ID_TEXT)).toBeNull();
		expect(view.queryByRole("button", { name: "Copy diagnostics" })).toBeNull();
	});
});
