import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** First-run screen: each LAN address is shown as text with its own copy button, and the discovery line follows the flag. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { SetupLanAccess } = await import("@/pages/setup/components/setup-lan-access");

const writeText = mock((_text: string) => Promise.resolve());

beforeAll(() => {
	Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});

afterEach(() => {
	cleanup();
	writeText.mockClear();
});

afterAll(() => {
	unregisterDom();
});

const ETH0_IPV4_LABEL = /eth0 \(IPv4\)/;

describe("SetupLanAccess", () => {
	test("lists each LAN address as text, in the order the server sent them", () => {
		const view = render(<SetupLanAccess addresses={["http://192.168.1.10:3030", "http://10.0.0.5:3030"]} discoveryEnabled />);

		const shown = Array.from(view.container.querySelectorAll("code"), (node) => node.textContent);

		expect(shown).toEqual(["http://192.168.1.10:3030", "http://10.0.0.5:3030"]);
	});

	test("says the app finds the server on its own while LAN discovery is on", () => {
		const view = render(<SetupLanAccess addresses={["http://192.168.1.10:3030"]} discoveryEnabled />);

		expect(view.getByText(m.setup_connect_discovery_on()).textContent).toBe(m.setup_connect_discovery_on());
		expect(view.queryByText(m.setup_connect_discovery_off())).toBeNull();
	});

	test("says the app needs an address typed in while LAN discovery is off", () => {
		const view = render(<SetupLanAccess addresses={["http://192.168.1.10:3030"]} discoveryEnabled={false} />);

		expect(view.getByText(m.setup_connect_discovery_off()).textContent).toBe(m.setup_connect_discovery_off());
		expect(view.queryByText(m.setup_connect_discovery_on())).toBeNull();
	});

	test("shows labeled IPv4 and IPv6 endpoints with their interface labels", () => {
		const endpoints = [
			{ url: "http://192.168.1.10:3030", address: "192.168.1.10", family: "IPv4" as const, interface: "eth0", label: "eth0 (IPv4)" },
			{ url: "http://[fe80::1%25eth0]:3030", address: "fe80::1", family: "IPv6" as const, interface: "eth0", label: "eth0 (IPv6)" },
		];
		const view = render(<SetupLanAccess addresses={["http://192.168.1.10:3030"]} endpoints={endpoints} discoveryEnabled />);

		expect(view.getByText("eth0 (IPv4)")).toBeTruthy();
		expect(view.getByText("eth0 (IPv6)")).toBeTruthy();
		expect(Array.from(view.container.querySelectorAll("code"), (node) => node.textContent)).toEqual([
			"http://192.168.1.10:3030",
			"http://[fe80::1%25eth0]:3030",
		]);
	});

	test("falls back to the old address list when no labeled endpoints are sent", () => {
		const view = render(<SetupLanAccess addresses={["http://192.168.1.10:3030"]} endpoints={[]} discoveryEnabled />);

		expect(Array.from(view.container.querySelectorAll("code"), (node) => node.textContent)).toEqual(["http://192.168.1.10:3030"]);
		expect(view.queryByText(ETH0_IPV4_LABEL)).toBeNull();
	});

	test("copies the address on its own row to the clipboard", async () => {
		const view = render(<SetupLanAccess addresses={["http://192.168.1.10:3030", "http://10.0.0.5:3030"]} discoveryEnabled={false} />);

		fireEvent.click(view.getByRole("button", { name: m.setup_connect_copy_address({ address: "http://10.0.0.5:3030" }) }));

		await waitFor(() => expect(writeText).toHaveBeenCalledWith("http://10.0.0.5:3030"));
		// The copied mark appears only after the write resolves; waiting for it keeps the state update inside the test.
		await waitFor(() => expect(view.container.querySelectorAll("svg.text-success")).toHaveLength(1));
		expect(writeText).toHaveBeenCalledTimes(1);
	});
});
