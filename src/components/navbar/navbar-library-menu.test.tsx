import { afterEach, describe, expect, mock, test } from "bun:test";

import { Film } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The libraries hover panel must tell a failed first read apart from an
 * empty catalog: the failure shows a message with a retry instead of a
 * silently empty list, while cached (or empty) answers render as before.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render } = await import("@testing-library/react");

let variant: "error" | "empty" | "libraries" = "error";
let refetches = 0;

const LIBRARY = { id: "lib-1", name: "Movies 4K", imageId: null, type: "movies" as const, icon: null };

function RouterLinkStub({ to, children }: { to?: string; children?: ReactNode }) {
	return <a href={to}>{children}</a>;
}

await mock.module("@tanstack/react-router", () => ({
	Link: RouterLinkStub,
	useLocation: () => "/dashboard",
}));

await mock.module("@/client/hooks/use-libraries", () => ({
	useLibrariesQuery: () => ({
		data: variant === "error" ? undefined : { data: variant === "libraries" ? [LIBRARY] : [] },
		isPending: false,
		isError: variant === "error",
		error: variant === "error" ? new Error("libraries read failed") : null,
		refetch: () => {
			refetches += 1;

			return Promise.resolve();
		},
	}),
}));

await mock.module("@/client/hooks/use-library-order", () => ({
	useLibraryOrder: () => ({ profileId: "profile-1", ids: [] }),
}));

await mock.module("@/components/library-icon", () => ({
	LibraryIcon: () => null,
}));

await mock.module("@/components/library-image", () => ({
	LibraryImage: () => null,
}));

function Passthrough({ children }: { children?: ReactNode }) {
	return <div>{children}</div>;
}

function LinkStub({ render: renderProp, children }: { render?: ReactElement; children?: ReactNode }) {
	return (
		<>
			{renderProp}
			{children}
		</>
	);
}

await mock.module("@/components/ui/navigation-menu", () => ({
	NavigationMenu: Passthrough,
	NavigationMenuContent: Passthrough,
	NavigationMenuItem: Passthrough,
	NavigationMenuLink: LinkStub,
	NavigationMenuList: Passthrough,
	NavigationMenuTrigger: LinkStub,
}));

const { NavbarLibraryMenu } = await import("@/components/navbar/navbar-library-menu");

const ENTRIES = [{ href: "/movies", label: "Movies", Icon: Film, libraryType: "movies" as const }];

afterEach(() => {
	cleanup();
	variant = "error";
	refetches = 0;
});
registerDomSuite(() => mock.restore());

describe("navbar library menu panel", () => {
	test("a cold failed read shows a retryable error instead of a silently empty list", () => {
		const view = render(<NavbarLibraryMenu entries={ENTRIES} />);

		expect(view.getByText("Movie libraries")).toBeTruthy();
		expect(view.getByText("Could not load libraries")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(refetches).toBe(1);
	});

	test("a successful empty read shows an empty-state message instead of a blank panel", () => {
		variant = "empty";
		const view = render(<NavbarLibraryMenu entries={ENTRIES} />);

		expect(view.getByText("Movie libraries")).toBeTruthy();
		expect(view.getByText("No libraries found.")).toBeTruthy();
		expect(view.getByText("Ask the server administrator to add a library. Titles will show up here once it is set up.")).toBeTruthy();
		expect(view.queryByText("Could not load libraries")).toBeNull();
		expect(view.queryByRole("button", { name: "Try again" })).toBeNull();
	});

	test("a successful read lists the libraries as before", () => {
		variant = "libraries";
		const view = render(<NavbarLibraryMenu entries={ENTRIES} />);

		expect(view.getByText("Movies 4K")).toBeTruthy();
		expect(view.queryByText("Could not load libraries")).toBeNull();
	});
});
