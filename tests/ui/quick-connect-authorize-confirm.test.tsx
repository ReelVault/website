import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/**
 * The authorize box reads who started a code first and waits for an explicit confirmation before it authorizes the
 * device. A code the server does not know (404) gets the invalid code message and authorizes nothing.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the box.
ensureDom();
registerDomSuite();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { QuickConnectAuthorizeBox } = await import("@/pages/auth/quick-connect/sections/quick-connect-authorize-box");
const { m } = await import("@/paraglide/messages");
const { toast } = await import("@/utils/toast-facade");

overwriteGetLocale(() => "en");

const CHROME_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const REQUEST_URL = "/v1/auth/quick-connect/request";
const CONFIRM_LABEL = m.auth_quick_connect_confirm_button();
const CONNECT_LABEL = m.auth_quick_connect_connect_button();

function renderBox() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<QuickConnectAuthorizeBox initialCode="" user={{ name: "Anna" }} onRedeem={() => Promise.resolve()} />
		</QueryClientProvider>,
	);
}

/** Types a complete code and submits the form, as the user does. */
function submitCode(view: ReturnType<typeof renderBox>, code: string) {
	const input = view.container.querySelector<HTMLInputElement>("#authorize-device-code");
	if (input === null) throw new Error("the code field is not rendered");

	fireEvent.change(input, { target: { value: code } });
	const form = view.container.querySelector("form");
	if (form === null) throw new Error("the code form is not rendered");

	fireEvent.submit(form);
}

function requestResponse() {
	return {
		code: "AB2C-9FGH",
		initiator: {
			userAgent: CHROME_ON_WINDOWS,
			address: "192.168.1.20",
			initiatedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
		},
	};
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("quick-connect authorize confirmation", () => {
	test("the code is described first, and nothing is authorized until the user confirms", async () => {
		const request = spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const authorize = spyOn(reelvault.auth, "quickConnectAuthorize").mockResolvedValue({ success: true });
		const view = renderBox();

		submitCode(view, "AB2C9FGH");

		await view.findByText(CONFIRM_LABEL);
		expect(request).toHaveBeenCalledWith("AB2C-9FGH");
		expect(authorize).not.toHaveBeenCalled();

		// The device is shown in short form, with the full user agent kept in the title.
		const device = view.getByText("Chrome · Windows");
		expect(device.getAttribute("title")).toBe(CHROME_ON_WINDOWS);
		expect(view.getByText("192.168.1.20")).toBeTruthy();
		expect(view.getByText(m.auth_quick_connect_request_started())).toBeTruthy();
		expect(view.queryByRole("textbox")).toBeNull();
	});

	test("confirming authorizes the code that was described", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const authorize = spyOn(reelvault.auth, "quickConnectAuthorize").mockResolvedValue({ success: true });
		const success = spyOn(toast, "success").mockImplementation(() => undefined);
		const view = renderBox();

		submitCode(view, "AB2C9FGH");
		fireEvent.click(await view.findByRole("button", { name: CONFIRM_LABEL }));

		await waitFor(() => expect(authorize).toHaveBeenCalledWith("AB2C-9FGH"));
		await view.findByText(m.auth_device_linked());
		expect(success).toHaveBeenCalled();
	});

	test("cancelling returns to the code entry without authorizing", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const authorize = spyOn(reelvault.auth, "quickConnectAuthorize").mockResolvedValue({ success: true });
		const view = renderBox();

		submitCode(view, "AB2C9FGH");
		fireEvent.click(await view.findByRole("button", { name: m.common_cancel() }));

		await view.findByRole("button", { name: CONNECT_LABEL });
		expect(authorize).not.toHaveBeenCalled();
	});

	test("a code the server does not know shows the invalid code message and authorizes nothing", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockRejectedValue(
			new ReelVaultError(404, "Not Found", { code: "quick_connect.code_invalid" }, REQUEST_URL),
		);
		const authorize = spyOn(reelvault.auth, "quickConnectAuthorize").mockResolvedValue({ success: true });
		const error = spyOn(toast, "error").mockImplementation(() => undefined);
		const view = renderBox();

		submitCode(view, "AB2C9FGH");

		await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
		expect(error.mock.calls[0]?.[0]).toBe(m.auth_invalid_code());
		expect(view.queryByText(CONFIRM_LABEL)).toBeNull();
		expect(authorize).not.toHaveBeenCalled();
	});
});
