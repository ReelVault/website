import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";

import { act, cleanup, fireEvent, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * F-40 / DEC-10: the clickable controls on the analytics, audit and libraries admin screens must grow to
 * 40 px on coarse pointers while desktop density stays unchanged. Visual-only labels keep their size.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());
afterEach(() => cleanup());
afterAll(() => unregisterDom());

const { AuditEntryRow } = await import("@/pages/admin/audit/components/audit-entry-row");

const entry = {
	id: "audit-1",
	actorUserId: null,
	action: "update" as const,
	resourceType: "library",
	resourceId: null,
	resourceName: null,
	summary: "Changed a library",
	before: null,
	after: null,
	requestId: null,
	ipAddress: null,
	userAgent: null,
	createdAt: "2026-01-02T03:04:05.000Z",
};

describe("touch targets on the admin screens", () => {
	test("the audit row action stays a keyboard-reachable native button and toggles on activation", () => {
		const view = render(<AuditEntryRow entry={entry} />);
		const row = view.getByRole("button", { expanded: false }) as HTMLButtonElement;

		expect(row.tagName).toBe("BUTTON");
		expect(row.tabIndex).toBe(0);
		expect(row.hasAttribute("disabled")).toBe(false);
		act(() => row.focus());
		expect(document.activeElement).toBe(row);

		fireEvent.click(row);
		expect(view.getByRole("button", { expanded: true }).getAttribute("data-entry-id")).toBe("audit-1");
	});
});
