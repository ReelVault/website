import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import type { AuditEntryItem } from "@/pages/admin/audit/components/audit-detail-inspector";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The inspector's copy buttons are icon-only; each must carry an accessible
 * name, not just a hover `title`. The resource links render as plain anchors
 * so the inspector can mount without a router.
 */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function MockLink({ children, className }: { children?: ReactNode; className?: string }) {
	return (
		<a href="/" className={className}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({
	Link: MockLink,
}));

const { cleanup, render } = await import("@testing-library/react");
const { AuditDetailInspector } = await import("@/pages/admin/audit/components/audit-detail-inspector");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());
afterAll(() => mock.restore());

const entry = {
	id: "audit-1",
	action: "metadata.update",
	resourceType: "metadata",
	resourceId: "metadata-1",
	resourceName: "A title",
	actorUserId: "user-1",
	ipAddress: "127.0.0.1",
	requestId: "request-1",
	userAgent: null,
	before: null,
	after: null,
	createdAt: "2026-01-02T03:04:05.000Z",
} as unknown as AuditEntryItem;

describe("audit detail inspector copy buttons", () => {
	test("resource, actor and IP copy buttons expose their names", () => {
		const view = render(<AuditDetailInspector entry={entry} />);

		expect(view.getByRole("button", { name: "Copy resource ID" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Copy actor ID" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Copy IP" })).toBeTruthy();
	});
});
