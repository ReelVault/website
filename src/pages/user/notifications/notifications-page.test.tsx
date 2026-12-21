import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * A failed refetch of the notifications page keeps the loaded list without a
 * full error state above it; the error state appears only with no cached data.
 */

ensureDom();
overwriteGetLocale(() => "en");

let pageData: { data: Array<{ id: string }>; totalPages: number } | undefined;
let pageError: Error | null = null;
let refetchCalls = 0;

await mock.module("@/client/hooks/use-notifications", () => ({
	useNotifications: () => ({
		markRead: () => undefined,
		markAllRead: () => undefined,
		isMarkingRead: false,
		isMarkingAllRead: false,
		deleteNotification: () => undefined,
		deleteNotifications: () => undefined,
		isDismissing: false,
	}),
	useNotificationsPage: () => ({
		data: pageData,
		isLoading: false,
		isFetching: false,
		error: pageError,
		refetch: () => {
			refetchCalls++;

			return Promise.resolve();
		},
	}),
	useUnreadNotificationCount: () => ({ data: { count: 0 } }),
}));

function StubLazyRender({ children }: { children: () => unknown }) {
	return <>{children() as never}</>;
}

await mock.module("@/components/lazy-render", () => ({
	LazyRender: StubLazyRender,
}));

function StubNotificationCard({ notification }: { notification: { id: string } }) {
	return <div>{notification.id}</div>;
}

await mock.module("@/pages/user/notifications/components/notification-card", () => ({
	NotificationCard: StubNotificationCard,
}));

await mock.module("@/pages/user/notifications/sections/notifications-filter-bar", () => ({
	NotificationsFilterBar: () => null,
}));

function StubUserPageHeader({ title }: { title: string }) {
	return <h1>{title}</h1>;
}

await mock.module("@/pages/user/components/user-ui", () => ({
	UserPageHeader: StubUserPageHeader,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { default: NotificationsPage } = await import("@/pages/user/notifications/notifications-page");

afterEach(() => {
	pageData = undefined;
	pageError = null;
	refetchCalls = 0;
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("notifications page", () => {
	test("a failed refetch with cached notifications keeps the list and shows no error state", () => {
		pageData = { data: [{ id: "notif-1" }], totalPages: 1 };
		pageError = new Error("offline");
		const view = render(<NotificationsPage />);

		expect(view.getByText("notif-1")).toBeTruthy();
		expect(view.queryByText("Could not fetch notifications.")).toBeNull();
		expect(view.queryByText("No notifications")).toBeNull();
	});

	test("a failed first read shows the error state with a retry, not the empty state", () => {
		pageError = new Error("offline");
		const view = render(<NotificationsPage />);

		expect(view.getByText("Could not fetch notifications.")).toBeTruthy();
		expect(view.queryByText("No notifications")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetchCalls).toBe(1);
	});
});
