import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** The setup status prefers labeled IPv4/IPv6 endpoints and falls back to the old address list. */

ensureDom();

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useIsSetupRequired } = await import("@/client/hooks/use-setup-status");

const originalFetch = globalThis.fetch;
let setupPayload: unknown = {};

globalThis.fetch = mock(() =>
	Promise.resolve(
		new Response(JSON.stringify(setupPayload), {
			status: 200,
			headers: { "content-type": "application/json" },
		}),
	),
) as unknown as typeof fetch;

afterEach(() => {
	cleanup();
});
registerDomSuite(() => {
	globalThis.fetch = originalFetch;
	mock.restore();
});

function wrapper({ children }: { children: ReactNode }) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return createElement(QueryClientProvider, { client }, children);
}

describe("setup status LAN endpoints", () => {
	test("exposes labeled lanEndpoints and derives addresses from them", async () => {
		setupPayload = {
			required: true,
			tokenRequired: false,
			next: "setup",
			lanAddresses: ["http://192.168.1.10:3030"],
			lanEndpoints: [
				{ url: "http://192.168.1.10:3030", address: "192.168.1.10", family: "IPv4", interface: "eth0", label: "eth0 (IPv4)" },
				{ url: "http://[fe80::1%25eth0]:3030", address: "fe80::1", family: "IPv6", interface: "eth0", label: "eth0 (IPv6)" },
			],
			discoveryEnabled: true,
		};
		const { result } = renderHook(() => useIsSetupRequired(), { wrapper });

		await waitFor(() => expect(result.current.lanEndpoints).toHaveLength(2));
		expect(result.current.lanEndpoints.map((endpoint) => endpoint.label)).toEqual(["eth0 (IPv4)", "eth0 (IPv6)"]);
		expect(result.current.lanAddresses).toEqual(["http://192.168.1.10:3030", "http://[fe80::1%25eth0]:3030"]);
	});

	test("falls back to the old lanAddresses when lanEndpoints is absent", async () => {
		setupPayload = {
			required: true,
			tokenRequired: false,
			next: "setup",
			lanAddresses: ["http://10.0.0.5:3030"],
			discoveryEnabled: false,
		};
		const { result } = renderHook(() => useIsSetupRequired(), { wrapper });

		await waitFor(() => expect(result.current.lanAddresses).toEqual(["http://10.0.0.5:3030"]));
		expect(result.current.lanEndpoints).toEqual([]);
	});
});
