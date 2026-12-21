import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { Film } from "lucide-react";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The bottom bar marks the active destination for assistive tech and truncates long labels. */

ensureDom();
overwriteGetLocale(() => "en");

const seenActiveProps: Array<{ className?: string }> = [];

function RouterLinkStub({
	to,
	activeProps,
	children,
	className,
}: {
	to?: string;
	activeProps?: { className?: string };
	children?: ReactNode;
	className?: string;
}) {
	if (activeProps) seenActiveProps.push(activeProps);

	return (
		<a href={to} className={[className, activeProps?.className].filter(Boolean).join(" ")}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({
	Link: RouterLinkStub,
}));

const { cleanup, render } = await import("@testing-library/react");
const { NavbarBottomBar } = await import("@/components/navbar/navbar-bottom-bar");

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("navbar bottom bar", () => {
	test("active links get the active class without duplicating the router's aria-current, and labels truncate", () => {
		seenActiveProps.length = 0;
		const view = render(<NavbarBottomBar links={[{ label: "Local videos", href: "/local-videos", Icon: Film }]} />);

		const link = view.getByRole("link", { name: "Local videos" });
		// TanStack Router's Link sets aria-current="page" itself; activeProps must not duplicate it.
		expect(seenActiveProps[0]).not.toHaveProperty("aria-current");
		expect(seenActiveProps[0]?.className).toContain("bg-primary");
		expect(link.className).toContain("min-w-0");
		expect(view.getByText("Local videos").className).toContain("truncate");
	});
});
