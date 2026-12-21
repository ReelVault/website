import { afterEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MouseEventHandler, ReactElement, ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The mark-read check is a sibling of the menu item row, never its child: a
 * focusable button nested inside a composite menuitem cannot be reached by
 * the menu's keyboard model. Clicking the check only marks read; activating
 * the row itself marks read and follows the server link.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const markRead = mock((_id: string) => Promise.resolve());
const markAllRead = mock(() => Promise.resolve());
const navigate = mock((_input: { to: string }) => Promise.resolve());

const UNREAD_NOTIFICATION = {
	id: "notification-1",
	type: "system",
	title: "Server update",
	message: "A new version is ready",
	data: {},
	readAt: null,
	createdAt: new Date().toISOString(),
	link: "/details/title-1",
};

await mockRouter({ useNavigate: () => navigate });

let notificationsFailed = false;
let notificationsHasData = false;
let notificationRefetches = 0;

await mock.module("@/client/hooks/use-notifications", () => ({
	useNotifications: () => ({
		notifications: notificationsFailed ? [] : [UNREAD_NOTIFICATION],
		hasData: notificationsFailed ? notificationsHasData : true,
		isLoading: false,
		error: notificationsFailed ? new Error("notifications read failed") : null,
		refetch: () => {
			notificationRefetches += 1;
			return Promise.resolve();
		},
		markRead,
		markAllRead,
		isMarkingRead: false,
		isMarkingAllRead: false,
	}),
	useUnreadNotificationCount: () => ({ data: { count: 1 } }),
}));

await mock.module("@/client/hooks/use-library-metadata", () => ({
	useNewIn7DaysCount: () => ({ data: undefined }),
}));

await mock.module("@/client/library-queries", () => ({
	librariesQueryOptions: () => ({
		queryKey: ["libraries"],
		queryFn: () => Promise.resolve({ data: [] }),
	}),
}));

/** The menu primitives are stubbed to plain elements; the row structure and handlers under test are the component's own. */
function DropdownMenuStub({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function DropdownMenuTriggerStub({ render: renderProp }: { render?: ReactElement }) {
	return renderProp ?? null;
}

function DropdownMenuContentStub({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function DropdownMenuItemStub({ children, onClick }: { children?: ReactNode; onClick?: MouseEventHandler<HTMLButtonElement> }) {
	return (
		<button type="button" role="menuitem" onClick={onClick}>
			{children}
		</button>
	);
}

await mock.module("@/components/ui/dropdown-menu", () => ({
	DropdownMenu: DropdownMenuStub,
	DropdownMenuTrigger: DropdownMenuTriggerStub,
	DropdownMenuContent: DropdownMenuContentStub,
	DropdownMenuItem: DropdownMenuItemStub,
}));

const { NavbarNotifications } = await import("@/components/navbar/navbar-notifications");

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

afterEach(() => {
	cleanup();
	markRead.mockClear();
	markAllRead.mockClear();
	navigate.mockClear();
	notificationsFailed = false;
	notificationsHasData = false;
	notificationRefetches = 0;
});
registerDomSuite(() => mock.restore());

describe("navbar notifications", () => {
	test("the mark-read button is a sibling of the menu item, not its descendant", () => {
		const view = render(<NavbarNotifications />, { wrapper });
		const check = view.getByRole("button", { name: "Mark as read: Server update" });

		expect(check.closest('[role="menuitem"]')).toBeNull();
		expect(view.getByRole("menuitem").contains(check)).toBe(false);
		expect(view.queryByRole("button", { name: "Mark as read" })).toBeNull();
	});

	test("clicking the check only marks the notification read, without navigating", async () => {
		const view = render(<NavbarNotifications />, { wrapper });

		fireEvent.click(view.getByRole("button", { name: "Mark as read: Server update" }));

		await waitFor(() => expect(markRead).toHaveBeenCalledTimes(1));
		expect(markRead.mock.calls[0]?.[0]).toBe("notification-1");
		expect(navigate).not.toHaveBeenCalled();
	});

	test("a failed list read shows a retryable error instead of claiming there are no notifications", () => {
		notificationsFailed = true;
		const view = render(<NavbarNotifications />, { wrapper });

		expect(view.queryByText("No notifications")).toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(notificationRefetches).toBe(1);
	});

	test("an empty cached answer keeps the no-notifications state when a refetch fails", () => {
		notificationsFailed = true;
		notificationsHasData = true;
		const view = render(<NavbarNotifications />, { wrapper });

		expect(view.getByText("No notifications")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("activating the row marks the notification read and follows its internal link", async () => {
		const view = render(<NavbarNotifications />, { wrapper });

		fireEvent.click(view.getByRole("menuitem"));

		await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
		expect(markRead.mock.calls[0]?.[0]).toBe("notification-1");
		expect(navigate.mock.calls[0]?.[0]).toEqual({ to: "/details/title-1" });
	});
});
