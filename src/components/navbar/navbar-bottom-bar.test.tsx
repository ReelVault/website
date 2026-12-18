import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { Film } from "lucide-react";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The bottom bar marks the active destination for assistive tech and truncates long labels. */

ensureDom();
overwriteGetLocale(() => "en");

function RouterLinkStub({
	to,
	activeProps,
	children,
	className,
}: {
	to?: string;
	activeProps?: { className?: string; "aria-current"?: "page" };
	children?: ReactNode;
	className?: string;
}) {
	return (
		<a href={to} className={[className, activeProps?.className].filter(Boolean).join(" ")} aria-current={activeProps?.["aria-current"]}>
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
	test("active links carry aria-current and labels truncate", () => {
		const view = render(<NavbarBottomBar links={[{ label: "Local videos", href: "/local-videos", Icon: Film }]} />);

		const link = view.getByRole("link", { name: "Local videos" });
		expect(link.getAttribute("aria-current")).toBe("page");
		expect(link.className).toContain("min-w-0");
		expect(view.getByText("Local videos").className).toContain("truncate");
	});
});
