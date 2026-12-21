import { describe, expect, it } from "bun:test";

import type { SystemSettingItemView } from "@reelvault/sdk";

import { buildInitial, mergeSettingValues, readItemValue } from "@/pages/admin/settings/components/settings-group-form-utils";

function item(key: string, value: unknown): SystemSettingItemView {
	return { key, group: "resources", type: typeof value, value, default: value, isCustom: false };
}

describe("settings form values", () => {
	it("builds nested values for dotted setting keys", () => {
		const values = buildInitial([item("system.resources.monitoringEnabled", true), item("ffmpeg.crf", 23)]);

		expect(values).toEqual({
			system: { resources: { monitoringEnabled: true } },
			ffmpeg: { crf: 23 },
		});
	});

	it("reads dotted keys from the nested values", () => {
		const values = buildInitial([item("system.resources.monitoringEnabled", true)]);

		expect(readItemValue(values, "system.resources.monitoringEnabled")).toBe(true);
		expect(readItemValue(values, "system.resources.missing")).toBeUndefined();
	});

	it("merges a server change per field: dirty values kept, clean values adopted", () => {
		const previous = [item("fixture.greeting", "hello"), item("fixture.enabled", true), item("fixture.dropped", 1)];
		// The user edited only the greeting since the last sync.
		const current: Record<string, unknown> = { fixture: { greeting: "my draft", enabled: true, dropped: 1 } };

		const next = [item("fixture.greeting", "changed elsewhere"), item("fixture.enabled", false), item("fixture.added", "new")];
		const merged = mergeSettingValues(previous, current, next);

		expect(readItemValue(merged, "fixture.greeting")).toBe("my draft");
		expect(readItemValue(merged, "fixture.enabled")).toBe(false);
		expect(readItemValue(merged, "fixture.added")).toBe("new");
		expect(readItemValue(merged, "fixture.dropped")).toBeUndefined();
	});
});
