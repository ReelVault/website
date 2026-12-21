import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let variant: "cached-error" | "cold-error" = "cached-error";
const policy = { id: "policy-1", name: "Kids" };
const rule = { key: "restrictRatings" };

function queryResult(data: unknown, failed: boolean) {
	return {
		data,
		isError: failed,
		isPending: false,
		isSuccess: !failed,
		error: failed ? new Error("read failed") : null,
		refetch: () => Promise.resolve(),
	};
}

await mock.module("@/client/hooks/use-admin-profile-policies", () => ({
	useAdminProfilePolicies: () => ({
		policiesQuery: queryResult(variant === "cold-error" ? undefined : [policy], true),
		rulesQuery: queryResult([rule], false),
		templatesQuery: { data: [] },
		ratingsQuery: { data: undefined },
		createMutation: { mutateAsync: () => Promise.resolve(), isPending: false },
		updateMutation: { mutateAsync: () => Promise.resolve(), isPending: false, variables: undefined },
		deleteMutation: { mutateAsync: () => Promise.resolve() },
	}),
}));

function PolicyCardStub({ policy: item }: { policy: { name: string } }) {
	return <div>{item.name}</div>;
}
function PolicyCreatePanelStub() {
	return null;
}

await mock.module("@/pages/admin/profile-policies/components/policy-card", () => ({
	PolicyCard: PolicyCardStub,
}));
await mock.module("@/pages/admin/profile-policies/components/policy-create-panel", () => ({
	PolicyCreatePanel: PolicyCreatePanelStub,
}));

const { cleanup, render } = await import("@testing-library/react");
const { default: AdminProfilePoliciesPage } = await import("@/pages/admin/profile-policies/profile-policies-page");

afterEach(() => {
	cleanup();
	variant = "cached-error";
});
afterAll(() => mock.restore());
registerDomSuite();

describe("admin profile policies page", () => {
	test("a failed refetch of one read keeps the cached policy cards", () => {
		const view = render(<AdminProfilePoliciesPage />);

		expect(view.getByText("Kids")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("a failure without cached data shows the error state", () => {
		variant = "cold-error";
		const view = render(<AdminProfilePoliciesPage />);

		expect(view.queryByText("Kids")).toBeNull();
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();
	});
});
