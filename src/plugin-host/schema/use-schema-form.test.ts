import { afterEach, describe, expect, test } from "bun:test";

import type { PluginUiSchemaSurface } from "@reelvault/sdk/plugin";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import type { SchemaContext } from "./binding";
import { useSchemaForm } from "./use-schema-form";

ensureDom();
registerDomSuite();

const { act, cleanup, renderHook } = await import("@testing-library/react");

const CONTEXT: SchemaContext = {
	protocolVersion: 2,
	pluginId: "org.example",
	params: {},
	locale: "en",
	theme: "dark",
	apiBaseUrl: "http://localhost:3030",
};

const SCHEMA: PluginUiSchemaSurface = {
	body: [
		{ type: "field", name: "status", input: "text", label: "Status", default: "{{data.report.status}}" },
		{ type: "field", name: "notes", input: "text", label: "Notes", default: "{{data.report.notes}}" },
	],
};

afterEach(cleanup);

function renderForm(dataValues: Record<string, unknown>, dataStamp: string) {
	return renderHook(
		(props: { dataValues: Record<string, unknown>; dataStamp: string }) =>
			useSchemaForm(SCHEMA, CONTEXT, props.dataValues, props.dataStamp),
		{ initialProps: { dataValues, dataStamp } },
	);
}

describe("schema form late defaults", () => {
	test("fills untouched fields when the source stamp changes", () => {
		const { result, rerender } = renderForm({}, "0");

		expect(result.current.formValues.status).toBeUndefined();

		rerender({ dataValues: { report: { status: "open", notes: "note" } }, dataStamp: "1" });

		expect(result.current.formValues.status).toBe("open");
		expect(result.current.formValues.notes).toBe("note");
	});

	test("a touched field survives a later data update while untouched fields follow it", () => {
		const { result, rerender } = renderForm({ report: { status: "open", notes: "note" } }, "1");

		act(() => result.current.setField("status", "closed"));
		rerender({ dataValues: { report: { status: "reopened", notes: "updated" } }, dataStamp: "2" });

		expect(result.current.formValues.status).toBe("closed");
		expect(result.current.formValues.notes).toBe("updated");
	});

	test("an unchanged stamp does not re-merge, and an equal merge keeps the form identity", () => {
		const { result, rerender } = renderForm({ report: { status: "open", notes: "note" } }, "1");

		const settled = result.current.formValues;
		// Same stamp, different payload object: not a data arrival, no merge.
		rerender({ dataValues: { report: { status: "changed", notes: "changed" } }, dataStamp: "1" });
		expect(result.current.formValues).toBe(settled);
		expect(result.current.formValues.status).toBe("open");

		// New stamp, equal defaults: merge bails out on the same object.
		rerender({ dataValues: { report: { status: "open", notes: "note" } }, dataStamp: "2" });
		expect(result.current.formValues).toBe(settled);
	});
});
