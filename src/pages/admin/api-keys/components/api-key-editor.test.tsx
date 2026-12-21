import { afterEach, describe, expect, mock, test } from "bun:test";

import type { ApiKey } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** API key create/edit are pages; a created or rotated secret is shown inline exactly once. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { CreateApiKeyForm, EditApiKeyForm } = await import("@/pages/admin/api-keys/components/api-key-form");
const { ApiKeySecretPanel } = await import("@/pages/admin/api-keys/components/api-key-secret-panel");

afterEach(cleanup);
registerDomSuite();

const apiKey: ApiKey = {
	id: "key-1",
	name: "Integration",
	keyPrefix: "rv_live_12",
	scope: "read_only",
	createdAt: "2026-01-01T00:00:00.000Z",
	createdByName: "Ada",
	expiresAt: "2026-06-01T00:00:00.000Z",
	lastUsedAt: null,
};

describe("admin API key forms", () => {
	test("create sends the name, scope and expiry in one payload", async () => {
		const onCreate = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<CreateApiKeyForm onCreate={onCreate} onCancel={() => undefined} isPending={false} />);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.change(view.getByLabelText("Name"), { target: { value: "  Integration  " } });
		fireEvent.change(view.getByLabelText("Expires in (days)"), { target: { value: "30" } });
		fireEvent.click(view.getByRole("button", { name: "Create key" }));

		await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
		expect(onCreate).toHaveBeenCalledWith({ name: "Integration", scope: "read_only", expiresAtDays: 30 });
	});

	test("create refuses an empty name", () => {
		const onCreate = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<CreateApiKeyForm onCreate={onCreate} onCancel={() => undefined} isPending={false} />);

		expect((view.getByRole("button", { name: "Create key" }) as HTMLButtonElement).disabled).toBe(true);
		expect(onCreate).not.toHaveBeenCalled();
	});

	test("edit sends a renamed key with a new expiry and keeps the scope read-only", async () => {
		const onSave = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<EditApiKeyForm apiKey={apiKey} onSave={onSave} onCancel={() => undefined} isPending={false} />);

		expect(view.getByText("The scope cannot be changed after creation. Create a new key to change it.")).toBeTruthy();
		fireEvent.change(view.getByLabelText("Name"), { target: { value: "Renamed" } });
		fireEvent.change(view.getByLabelText("Expires in (days)"), { target: { value: "90" } });
		fireEvent.click(view.getByRole("button", { name: "Save" }));

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: "Renamed", expiresAtDays: 90 }));
	});

	test("edit can remove the expiry without touching the secret", async () => {
		const onSave = mock<(body: unknown) => Promise<unknown>>(() => Promise.resolve());
		const view = render(<EditApiKeyForm apiKey={apiKey} onSave={onSave} onCancel={() => undefined} isPending={false} />);

		fireEvent.click(view.getByRole("checkbox", { name: "Never expires" }));
		fireEvent.click(view.getByRole("button", { name: "Save" }));

		await waitFor(() => expect(onSave).toHaveBeenCalledWith({ name: "Integration", expiresAtDays: null }));
	});
});

describe("admin API key secret reveal", () => {
	test("shows the secret inline, copyable, with the one-time warning and no dialog", () => {
		const onDone = mock();
		const view = render(<ApiKeySecretPanel secret="rv_live_secret_value" title="Key created" onDone={onDone} />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByLabelText("API key").textContent).toBe("rv_live_secret_value");
		expect(view.getByText("Copy the secret now — it is shown only once and cannot be recovered.")).toBeTruthy();
		expect(view.getByRole("button", { name: "Copy" })).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Done" }));
		expect(onDone).toHaveBeenCalledTimes(1);
	});
});
