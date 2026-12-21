import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

let variant: "error" | "empty" = "error";
let emptyCached = false;
let loading = false;
let refetches = 0;

await mock.module("@/client/hooks/use-profiles", () => ({
	useProfilePolicies: () => ({
		policies: [],
		hasData: variant === "error" ? emptyCached : true,
		isLoading: loading,
		isError: variant === "error",
		error: variant === "error" ? new Error("policies read failed") : null,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { ProfilePolicySelect } = await import("@/components/profile-policy-select");

afterEach(() => {
	cleanup();
	variant = "error";
	emptyCached = false;
	loading = false;
	refetches = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("profile policy select", () => {
	test("keeps a disabled control in place while the policies are loading", () => {
		loading = true;
		const view = render(<ProfilePolicySelect id="policy" value={null} onChange={() => undefined} />);

		expect(view.getByText("Profile policy")).toBeTruthy();
		const trigger = view.getByRole("combobox");
		expect(trigger.getAttribute("aria-busy")).toBe("true");
		expect((trigger as HTMLButtonElement).disabled).toBe(true);
	});

	test("a failed read with no policy shows a retryable error instead of vanishing", () => {
		const view = render(<ProfilePolicySelect id="policy" value={null} onChange={() => undefined} />);

		expect(view.getByText("Could not fetch the profile policies.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("a failed read with a policy shows the error instead of an empty select", () => {
		const view = render(<ProfilePolicySelect id="policy" value="policy-1" onChange={() => undefined} />);

		expect(view.getByText("Could not fetch the profile policies.")).toBeTruthy();
		expect(view.queryByRole("combobox")).toBeNull();
	});

	test("an empty cached answer keeps the control out of the form when a refetch fails", () => {
		emptyCached = true;
		const view = render(<ProfilePolicySelect id="policy" value={null} onChange={() => undefined} />);

		expect(view.container.textContent).toBe("");
		expect(view.queryByText("Could not fetch the profile policies.")).toBeNull();
	});

	test("a successful empty read with no policy keeps the control out of the form", () => {
		variant = "empty";
		const view = render(<ProfilePolicySelect id="policy" value={null} onChange={() => undefined} />);

		expect(view.container.textContent).toBe("");
	});
});
