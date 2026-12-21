import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { MediaMarker } from "@reelvault/sdk";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * The row actions are icon-only: `title` alone is not a reliable accessible
 * name, so copy/edit/delete must be findable by role + name on both the
 * desktop row and the mobile card.
 */

ensureDom();
overwriteGetLocale(() => "en");

function TestLink({ children }: { children?: ReactNode }) {
	return <span>{children}</span>;
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router, Link: TestLink }));

const { cleanup, render } = await import("@testing-library/react");
const { MarkerTableRow } = await import("@/pages/admin/markers/components/marker-table-row");
const { MarkerMobileCard } = await import("@/pages/admin/markers/components/marker-mobile-card");

const marker: MediaMarker = {
	id: "marker-1",
	mediaFileId: "file-1",
	type: "intro",
	startSeconds: 5,
	endSeconds: 20,
	label: "Opening",
	source: "manual",
	pluginId: null,
	createdAt: "2026-01-01T10:00:00Z",
	updatedAt: "2026-01-01T10:00:00Z",
};

const noop = () => undefined;

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("marker row actions", () => {
	test("desktop row icon buttons are named by the marker they act on, not only by a title", () => {
		const view = render(
			<table>
				<tbody>
					<MarkerTableRow marker={marker} onOpenEdit={noop} onDelete={noop} onCopy={noop} />
				</tbody>
			</table>,
		);

		expect(view.getByRole("button", { name: "Copy file ID for marker Opening" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Edit marker Opening" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Delete marker Opening" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Edit marker" })).toBeNull();
	});

	test("an unlabelled marker falls back to its type and time range in the action names", () => {
		const view = render(
			<table>
				<tbody>
					<MarkerTableRow marker={{ ...marker, label: null }} onOpenEdit={noop} onDelete={noop} onCopy={noop} />
				</tbody>
			</table>,
		);

		expect(view.getByRole("button", { name: "Edit marker Intro / Opening 00:05–00:20" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Delete marker Intro / Opening 00:05–00:20" })).toBeTruthy();
	});

	test("mobile card copy and delete triggers are both named by the marker", () => {
		const view = render(<MarkerMobileCard marker={marker} onOpenEdit={noop} onDelete={noop} onCopy={noop} />);

		expect(view.getByRole("button", { name: "Copy file ID for marker Opening" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Copy file ID" })).toBeNull();
		expect(view.getByRole("button", { name: "Delete marker Opening" })).toBeTruthy();
	});
});
