import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The signed-in "Show QR code" block makes its first code as it mounts and makes another only when "New code" is
 * pressed. An expired code stays on screen until then.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the block.
ensureDom();
registerDomSuite();

const { act, cleanup, fireEvent, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { reelvault } = await import("@/client/client");
const { QuickConnectVoucherSection } = await import("@/pages/auth/quick-connect/sections/quick-connect-voucher-section");
const { StrictMode } = await import("react");

overwriteGetLocale(() => "en");

const EXPIRED_TEXT = "This code has expired.";
const NEW_CODE_BUTTON = "New code";

function renderSection() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<QuickConnectVoucherSection />
		</QueryClientProvider>,
	);
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("signed-in show QR code block", () => {
	test("makes a code as it mounts, without a click", async () => {
		const generate = spyOn(reelvault.auth, "generateQuickConnect").mockResolvedValue({ code: "AB2C-9FGH", expiresIn: 60 });
		const view = renderSection();

		await view.findByText("AB2C-9FGH");
		expect(generate.mock.calls.length).toBe(1);
	});

	test("under StrictMode, which mounts twice in development, the first code is still made once", async () => {
		const generate = spyOn(reelvault.auth, "generateQuickConnect").mockResolvedValue({ code: "AB2C-9FGH", expiresIn: 60 });
		const view = render(
			<StrictMode>
				<QueryClientProvider client={new QueryClient()}>
					<QuickConnectVoucherSection />
				</QueryClientProvider>
			</StrictMode>,
		);

		await view.findByText("AB2C-9FGH");
		await act(async () => {
			await wait(50);
		});
		expect(generate.mock.calls.length).toBe(1);
	});

	test("New code makes another code", async () => {
		const generate = spyOn(reelvault.auth, "generateQuickConnect")
			.mockResolvedValueOnce({ code: "AB2C-9FGH", expiresIn: 60 })
			.mockResolvedValueOnce({ code: "EF3G-4H5J", expiresIn: 60 });
		const view = renderSection();

		await view.findByText("AB2C-9FGH");
		fireEvent.click(view.getByRole("button", { name: NEW_CODE_BUTTON }));

		await view.findByText("EF3G-4H5J");
		expect(generate.mock.calls.length).toBe(2);
	});

	test("an expired code stays until New code is pressed, and no code is made on its own", async () => {
		const generate = spyOn(reelvault.auth, "generateQuickConnect").mockResolvedValue({ code: "AB2C-9FGH", expiresIn: 0 });
		const view = renderSection();

		await view.findByText(EXPIRED_TEXT);
		await act(async () => {
			await wait(1200);
		});

		expect(generate.mock.calls.length).toBe(1);
		expect(view.getByRole("button", { name: NEW_CODE_BUTTON })).toBeTruthy();
	}, 10_000);
});
