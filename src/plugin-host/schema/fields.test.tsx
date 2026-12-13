import { afterEach, describe, expect, test } from "bun:test";
import type { PluginSchemaFieldNode } from "@reelvault/sdk/plugin";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import type { SchemaScope } from "./binding";
import { SchemaField } from "./fields";

/** Every schema field's label is programmatically tied to its control, required or not. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

const SCOPE: SchemaScope = {
	form: {},
	data: {},
	context: {
		protocolVersion: 1,
		pluginId: "fixture",
		params: {},
		locale: "en",
		theme: "light",
		apiBaseUrl: "",
	},
};

const TITLE_LABEL = /Title/;
const ENABLED_LABEL = /Enabled/;

function renderField(node: PluginSchemaFieldNode, value: unknown = "") {
	return render(<SchemaField node={node} scope={SCOPE} value={value} onChange={() => undefined} />);
}

afterEach(cleanup);
registerDomSuite();

describe("schema field labels", () => {
	test("a required text field is labelled by its label element and marked required", () => {
		const view = renderField({ type: "field", name: "title", input: "text", label: "Title", required: true });

		const input = view.getByLabelText(TITLE_LABEL);
		expect(input.tagName).toBe("INPUT");
		expect(input.getAttribute("aria-required")).toBe("true");
	});

	test("a textarea field is labelled by its label element", () => {
		const view = renderField({ type: "field", name: "notes", input: "textarea", label: "Notes" });

		expect(view.getByLabelText("Notes").tagName).toBe("TEXTAREA");
	});

	test("a number field is labelled by its label element", () => {
		const view = renderField({ type: "field", name: "count", input: "number", label: "Count", min: 1, max: 9 });

		const input = view.getByLabelText("Count");
		expect(input.getAttribute("type")).toBe("number");
	});

	test("a select field's trigger is referenced by its label", () => {
		const view = renderField({ type: "field", name: "mode", input: "select", label: "Mode", options: [{ label: "A", value: "a" }] }, "a");

		const trigger = view.getByRole("combobox");
		const label = view.container.querySelector("label");
		expect(label?.textContent).toContain("Mode");
		expect(label?.getAttribute("for")).toBe(trigger.id);
		expect(trigger.id).not.toBe("");
	});

	test("a switch takes its accessible name from the field label", () => {
		const view = renderField({ type: "field", name: "enabled", input: "switch", label: "Enabled", required: true }, false);

		const toggle = view.getByRole("switch", { name: ENABLED_LABEL });
		expect(toggle.getAttribute("aria-required")).toBe("true");
	});
});
