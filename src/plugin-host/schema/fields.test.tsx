import { afterEach, describe, expect, test } from "bun:test";
import type { PluginSchemaFieldNode } from "@reelvault/sdk/plugin";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import type { SchemaScope } from "./binding";
import { SchemaField } from "./fields";

/** Every schema field's label is programmatically tied to its control, required or not. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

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

const NUMBER_NODE: PluginSchemaFieldNode = { type: "field", name: "count", input: "number", label: "Count" };

describe("number field draft vs refreshed prop", () => {
	test("an uncommitted draft survives a refreshed prop value, and blur commits it", () => {
		const commits: unknown[] = [];
		const renderNumber = (value: number) =>
			render(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={value} onChange={(next) => commits.push(next)} />);
		const view = renderNumber(1);
		const input = () => view.getByLabelText("Count") as HTMLInputElement;

		fireEvent.change(input(), { target: { value: "12" } });
		expect(input().value).toBe("12");

		// A data-source refresh changes the prop default mid-edit: the draft stays.
		view.rerender(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={5} onChange={(next) => commits.push(next)} />);
		expect(input().value).toBe("12");

		fireEvent.blur(input());
		expect(commits).toEqual([12]);
	});

	test("a clean field adopts a refreshed prop value without committing", () => {
		const commits: unknown[] = [];
		const view = render(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={1} onChange={(next) => commits.push(next)} />);
		const input = () => view.getByLabelText("Count") as HTMLInputElement;
		expect(input().value).toBe("1");

		view.rerender(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={5} onChange={(next) => commits.push(next)} />);
		expect(input().value).toBe("5");
		expect(commits).toEqual([]);
	});

	test("a focused but untouched field adopts the refreshed value on blur instead of recommitting the stale draft", () => {
		const commits: unknown[] = [];
		const view = render(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={1} onChange={(next) => commits.push(next)} />);
		const input = () => view.getByLabelText("Count") as HTMLInputElement;

		fireEvent.focus(input());
		view.rerender(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={5} onChange={(next) => commits.push(next)} />);
		// While focused the visible text is left alone...
		expect(input().value).toBe("1");

		// ...and blur adopts the refreshed value rather than committing the stale one back.
		fireEvent.blur(input());
		expect(input().value).toBe("5");
		expect(commits).toEqual([]);
	});
});
