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

type ConstrainedFieldNode = PluginSchemaFieldNode & {
	minLength?: number;
	maxLength?: number;
	pattern?: { source: string; flags: string };
};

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

function renderField(node: PluginSchemaFieldNode | ConstrainedFieldNode, value: unknown = "") {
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

describe("schema field text guidance", () => {
	const constraints = { minLength: 4, maxLength: 8, pattern: { source: "^[a-z]+$", flags: "" } };

	test("text, textarea and secret inputs receive the declared length and pattern attributes", () => {
		const text = renderField({ type: "field", name: "code", input: "text", label: "Code", ...constraints });
		const textarea = renderField({ type: "field", name: "notes", input: "textarea", label: "Notes", ...constraints });
		const secret = renderField({ type: "field", name: "token", input: "secret", label: "Token", ...constraints });

		for (const control of [text.getByLabelText("Code"), textarea.getByLabelText("Notes"), secret.getByLabelText("Token")]) {
			expect(control.getAttribute("minLength")).toBe("4");
			expect(control.getAttribute("maxLength")).toBe("8");
			expect(control.getAttribute("pattern")).toBe("^[a-z]+$");
		}
	});

	test("fields without constraints keep no guidance attributes", () => {
		const view = renderField({ type: "field", name: "plain", input: "text", label: "Plain" });
		const control = view.getByLabelText("Plain");

		expect(control.getAttribute("minLength")).toBeNull();
		expect(control.getAttribute("maxLength")).toBeNull();
		expect(control.getAttribute("pattern")).toBeNull();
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

describe("number field range validation", () => {
	const RANGED_NODE: PluginSchemaFieldNode = { type: "field", name: "count", input: "number", label: "Count", min: 1, max: 10 };

	test("an out-of-range draft is reverted on blur, never committed, and explained inline", () => {
		const commits: unknown[] = [];
		const view = render(<SchemaField node={RANGED_NODE} scope={SCOPE} value={5} onChange={(next) => commits.push(next)} />);
		const input = () => view.getByLabelText("Count") as HTMLInputElement;

		fireEvent.focus(input());
		fireEvent.change(input(), { target: { value: "99" } });
		fireEvent.blur(input());

		expect(commits).toEqual([]);
		expect(input().value).toBe("5");
		expect(input().getAttribute("aria-invalid")).toBe("true");
		expect(view.getByRole("alert").textContent).toContain("1");
		expect(view.getByRole("alert").textContent).toContain("10");
	});

	test("a submit error from the host marks the control and is cleared when the prop is removed", () => {
		const view = render(
			<SchemaField node={NUMBER_NODE} scope={SCOPE} value={1} error="This field is required." onChange={() => undefined} />,
		);
		const input = view.getByLabelText("Count");

		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(input.getAttribute("aria-describedby")).toBe(`${input.id}-error`);
		expect(view.getByRole("alert").textContent).toBe("This field is required.");

		view.rerender(<SchemaField node={NUMBER_NODE} scope={SCOPE} value={1} onChange={() => undefined} />);
		expect(input.getAttribute("aria-invalid")).toBeNull();
		expect(view.queryByRole("alert")).toBeNull();
	});
});
