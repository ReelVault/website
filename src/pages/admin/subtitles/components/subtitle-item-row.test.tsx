import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { useAdminSubtitles } from "@/client/hooks/use-admin-subtitles";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Row actions must carry accessible names identifying the subtitle — a bare
 * "Select subtitle" / "Subtitle preview" / "More options" is identical on every row.
 */
ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();

const { cleanup, render } = await import("@testing-library/react");
const { SubtitleItemRow } = await import("@/pages/admin/subtitles/components/subtitle-item-row");

type SubtitleItem = NonNullable<ReturnType<typeof useAdminSubtitles>["data"]>["data"][number];

const noop = () => undefined;

function subtitleFixture(overrides: Record<string, unknown>): SubtitleItem {
	return {
		id: "sub-1",
		label: "Polish subs",
		language: "pl",
		format: "srt",
		type: "external",
		isDefault: false,
		isForced: false,
		mediaFileId: "file-12345678",
		...overrides,
	} as unknown as SubtitleItem;
}

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("admin subtitle row accessible names", () => {
	test("the checkbox is named by the subtitle label it selects", () => {
		const view = render(
			<SubtitleItemRow subtitle={subtitleFixture({})} onView={noop} onEdit={noop} onDelete={noop} selected={false} onToggleSelect={noop} />,
		);

		expect(view.getByRole("checkbox", { name: "Select subtitle Polish subs" })).toBeTruthy();
		expect(view.queryByRole("checkbox", { name: "Select subtitle" })).toBeNull();
	});

	test("the preview and more-options actions are named by the subtitle label", () => {
		const view = render(
			<SubtitleItemRow subtitle={subtitleFixture({})} onView={noop} onEdit={noop} onDelete={noop} selected={false} onToggleSelect={noop} />,
		);

		expect(view.getByRole("button", { name: "Preview subtitle Polish subs" })).toBeTruthy();
		expect(view.getByRole("button", { name: "More options for subtitle Polish subs" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Subtitle preview" })).toBeNull();
		expect(view.queryByRole("button", { name: "More options" })).toBeNull();
	});

	test("an unlabelled subtitle falls back to its language in the checkbox name", () => {
		const view = render(
			<SubtitleItemRow
				subtitle={subtitleFixture({ label: null })}
				onView={noop}
				onEdit={noop}
				onDelete={noop}
				selected={false}
				onToggleSelect={noop}
			/>,
		);

		expect(view.getByRole("checkbox", { name: "Select subtitle pl" })).toBeTruthy();
	});
});
