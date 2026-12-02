import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { HealthStatus } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * A server on the 1.4.0 contract must load without a false mismatch banner.
 * A different version still goes through the reload-once path.
 */

ensureDom();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { API_CONTRACT_VERSION } = await import("@/components/providers/api-contract.utils");
const { ApiContractProvider } = await import("@/components/providers/api-contract-provider");
const { m } = await import("@/paraglide/messages");

overwriteGetLocale(() => "en");

const originalCheck = reelvault.health.check.bind(reelvault.health);

function healthWith(apiContractVersion: string): HealthStatus {
	return {
		status: "ok",
		timestamp: "2026-01-01T00:00:00.000Z",
		uptime: 1,
		environment: "test",
		subsystems: [],
		apiContractVersion,
	};
}

function renderProvider() {
	return render(
		<ApiContractProvider>
			<div data-testid="app">app shell</div>
		</ApiContractProvider>,
	);
}

beforeEach(() => {
	sessionStorage.clear();
});

afterEach(() => {
	cleanup();
});

afterAll(() => {
	reelvault.health.check = originalCheck;
	unregisterDom();
});

describe("API contract check", () => {
	test("the expected version is the published 1.4.0 contract", () => {
		expect(API_CONTRACT_VERSION).toBe("1.4.0");
	});

	test("a server reporting 1.4.0 is accepted without a reload or a block", async () => {
		reelvault.health.check = () => Promise.resolve(healthWith("1.4.0"));

		const view = renderProvider();
		await waitFor(() => expect(view.getByTestId("app").textContent).toBe("app shell"));

		expect(view.queryByText(m.components_realtime_contract_mismatch())).toBeNull();
		expect(sessionStorage.length).toBe(0);
	});

	test("a different version still takes the reload-once path", async () => {
		reelvault.health.check = () => Promise.resolve(healthWith("0.9.0"));

		renderProvider();
		await waitFor(() => expect(sessionStorage.getItem("reelvault:api-contract-reload:development:0.9.0")).toBe("1"));
	});
});
