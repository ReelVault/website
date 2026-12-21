import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ComponentProps } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The live tail polls every few seconds: one failed poll must not blank the
 * log view that is already on screen — only a read without any data is the
 * error state.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

await mock.module("@/pages/admin/logs/components/log-viewer-header", () => ({
	LogViewerHeader: () => null,
}));
function LogFormattedViewerMock({ logs }: { logs: Array<{ msg?: string }> }) {
	return <div>{logs.map((log) => log.msg).join(" ")}</div>;
}

await mock.module("@/pages/admin/logs/components/log-formatted-viewer", () => ({
	LogFormattedViewer: LogFormattedViewerMock,
}));
await mock.module("@/pages/admin/logs/components/log-raw-viewer", () => ({
	LogRawViewer: () => null,
}));

const { LogViewerCard } = await import("@/pages/admin/logs/components/log-viewer-card");

type CardProps = ComponentProps<typeof LogViewerCard>;

const LOG_ROW: CardProps["logs"][number] = {
	levelName: "info",
	timestamp: "2026-01-01T00:00:00.000Z",
	msg: "server started",
};

function cardProps(overrides: Partial<CardProps>): CardProps {
	return {
		effectiveFileId: "current",
		viewMode: "formatted",
		hasCopied: false,
		totalEntries: 1,
		isFullscreen: false,
		isDeleting: false,
		isLoading: false,
		error: null,
		hasData: true,
		hasActiveFilters: false,
		logs: [LOG_ROW],
		page: 1,
		totalPages: 1,
		onCopyRaw: () => undefined,
		onDeleteFile: () => undefined,
		onToggleFullscreen: () => undefined,
		onRefetchLogs: () => undefined,
		onPageChange: () => undefined,
		...overrides,
	};
}

afterEach(cleanup);
registerDomSuite(() => mock.restore());

describe("log viewer card", () => {
	test("a failed poll with cached logs keeps the log lines", () => {
		const view = render(<LogViewerCard {...cardProps({ error: new Error("poll failed") })} />);

		expect(view.getByText("server started")).toBeTruthy();
		expect(view.queryByText("Error fetching logs")).toBeNull();
	});

	test("a failed read without cached data shows the error state", () => {
		const view = render(<LogViewerCard {...cardProps({ error: new Error("load failed"), hasData: false, logs: [] })} />);

		expect(view.getByText("Error fetching logs")).toBeTruthy();
		expect(view.queryByText("server started")).toBeNull();
	});
});
