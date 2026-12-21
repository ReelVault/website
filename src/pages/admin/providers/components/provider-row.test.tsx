import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { MetadataProviderConfiguration } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Every provider row repeats the drag handle, copy-ID button and enable
 * switch; each must be named by the provider it acts on. The switch carries
 * no name at all without one — screen readers announce a bare "switch".
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();
await mock.module("@dnd-kit/react/sortable", () => ({
	useSortable: () => ({
		ref: () => undefined,
		handleRef: () => undefined,
		isDragging: false,
	}),
}));

const { cleanup, render } = await import("@testing-library/react");
const { ProviderRow } = await import("@/pages/admin/providers/components/provider-row");

const provider: MetadataProviderConfiguration = {
	id: "tmdb",
	name: "TMDB",
	version: "1.0.0",
	pluginId: "plugin-1",
	priority: 1,
	enabled: true,
};

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("provider row accessible names", () => {
	test("move, copy-ID and the enable switch are named by the provider", () => {
		const view = render(<ProviderRow provider={provider} index={0} disabled={false} onToggle={() => undefined} />);

		expect(view.getByRole("button", { name: "Move provider TMDB" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Copy ID of provider TMDB" })).toBeTruthy();
		expect(view.getByRole("switch", { name: "Turn TMDB on or off" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Move provider" })).toBeNull();
		expect(view.queryByRole("button", { name: "Copy provider ID" })).toBeNull();
	});
});
