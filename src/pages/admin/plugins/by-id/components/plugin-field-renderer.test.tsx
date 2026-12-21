import { afterEach, describe, expect, test } from "bun:test";

import type { PluginConfigDetails } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { PluginFieldRenderer } from "./plugin-field-renderer";

/** Every plugin config field's label is programmatically tied to its control, like the host schema fields. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

type PluginField = PluginConfigDetails["fields"][number];

function renderField(field: PluginField, value: unknown, showSecret = false) {
	return render(
		<PluginFieldRenderer field={field} value={value} showSecret={showSecret} onToggleSecret={() => undefined} onChange={() => undefined} />,
	);
}

afterEach(cleanup);
registerDomSuite();

describe("plugin config field labels", () => {
	test("a boolean field's switch takes its accessible name from the label", () => {
		const view = renderField({ name: "enabled", type: "boolean", label: "Enabled" }, false);

		const toggle = view.getByRole("switch", { name: "Enabled" });
		expect(toggle.getAttribute("aria-labelledby")).toBe(view.container.querySelector("label")?.id ?? null);
	});

	test("a required boolean field is marked required", () => {
		const view = renderField({ name: "enabled", type: "boolean", label: "Enabled", required: true }, false);

		expect(view.getByRole("switch", { name: "Enabled" }).getAttribute("aria-required")).toBe("true");
	});

	test("a number field is labelled by its label element", () => {
		const view = renderField({ name: "count", type: "number", label: "Count", required: true }, 3);

		const input = view.getByLabelText("Count");
		expect(input.getAttribute("type")).toBe("number");
		expect(input.getAttribute("aria-required")).toBe("true");
	});

	test("a select field's trigger is referenced by its label", () => {
		const view = renderField({ name: "mode", type: "select", label: "Mode", options: [{ label: "A", value: "a" }] }, "a");

		const trigger = view.getByRole("combobox", { name: "Mode" });
		const label = view.container.querySelector("label");
		expect(label?.getAttribute("for")).toBe(trigger.id);
		expect(trigger.id).not.toBe("");
	});

	test("a text field is labelled by its label element", () => {
		const view = renderField({ name: "title", type: "string", label: "Title" }, "hello");

		expect(view.getByLabelText("Title").getAttribute("type")).toBe("text");
	});

	test("a secret field is labelled and its reveal toggle is named by its action", () => {
		const view = renderField({ name: "token", type: "secret", label: "Token" }, "");

		expect(view.getByLabelText("Token").getAttribute("type")).toBe("password");
		expect(view.getByRole("button", { name: "Show secret" })).toBeTruthy();
	});
});
