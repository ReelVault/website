import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const EMPTY_HINT = /Notification types appear here/;

let variant: "error" | "empty" | "types" = "error";
let refetches = 0;

await mock.module("@/client/hooks/use-notifications", () => ({
	useReceivedNotificationTypes: () => ({
		types: variant === "types" ? ["system"] : [],
		isLoading: false,
		isError: variant === "error",
		error: variant === "error" ? new Error("types read failed") : null,
		refetch: () => {
			refetches += 1;
			return Promise.resolve();
		},
	}),
}));

await mock.module("@/client/hooks/use-profiles", () => ({
	useProfilePreferences: () => ({
		preferences: { mutedNotificationTypes: "" },
		updatePreferences: () => Promise.resolve(),
		isSaving: false,
	}),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { MutedNotificationTypes } = await import("@/pages/user/settings/components/muted-notification-types");

afterEach(() => {
	cleanup();
	variant = "error";
	refetches = 0;
});
afterAll(() => mock.restore());
registerDomSuite();

describe("muted notification types", () => {
	test("a failed read shows a retryable error instead of claiming no types arrived yet", () => {
		const view = render(<MutedNotificationTypes profileId="profile-1" />);

		expect(view.getByText("Could not fetch the notification types.")).toBeTruthy();
		expect(view.queryByText(EMPTY_HINT)).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("a successful empty read keeps the empty hint", () => {
		variant = "empty";
		const view = render(<MutedNotificationTypes profileId="profile-1" />);

		expect(view.getByText(EMPTY_HINT)).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});
});
