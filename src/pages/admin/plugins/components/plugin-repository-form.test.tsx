import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PluginRepositoryForm } = await import("./plugin-repository-form");

afterEach(cleanup);
registerDomSuite();

function renderForm(onSubmit = mock(() => Promise.resolve())) {
	const view = render(<PluginRepositoryForm onSubmit={onSubmit} onCancel={() => undefined} isBusy={false} />);

	return { view, onSubmit };
}

describe("PluginRepositoryForm URL validation", () => {
	test("rejects a value that is not an http(s) URL and explains it inline", () => {
		const { view, onSubmit } = renderForm();
		const url = view.getByLabelText("Manifest URL");

		fireEvent.change(view.getByLabelText("Name"), { target: { value: "Catalog" } });
		fireEvent.change(url, { target: { value: "aaaaaaaaa" } });

		expect(url.getAttribute("aria-invalid")).toBe("true");
		expect(view.getByRole("alert").textContent).toBe("Enter a valid http(s) URL.");
		expect((view.getByRole("button", { name: "Add repository" }) as HTMLButtonElement).disabled).toBe(true);

		fireEvent.submit(view.container.querySelector("form") as HTMLFormElement);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	test("accepts a valid https URL", () => {
		const { view } = renderForm();

		fireEvent.change(view.getByLabelText("Name"), { target: { value: "Catalog" } });
		fireEvent.change(view.getByLabelText("Manifest URL"), { target: { value: "https://example.com/catalog.json" } });

		expect(view.queryByRole("alert")).toBeNull();
		expect((view.getByRole("button", { name: "Add repository" }) as HTMLButtonElement).disabled).toBe(false);
	});
});
