import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The bell shortcut carries the server count and links into the filtered library. */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

function MockLink({
	to,
	params,
	search,
	children,
}: {
	to: string;
	params: { id: string };
	search: { newIn7Days: string };
	children: ReactNode;
}) {
	return <a href={`${to.replace("$id", params.id)}?newIn7Days=${search.newIn7Days}`}>{children}</a>;
}

function MockDropdownMenuItem({ children, render }: { children: ReactNode; render?: ReactElement }) {
	return render ? cloneElement(render, undefined, children) : <div>{children}</div>;
}

const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router, Link: MockLink }));
await mock.module("@/components/ui/dropdown-menu", () => ({ DropdownMenuItem: MockDropdownMenuItem }));

const ITEMS_TEXT = /items/;

const { cleanup, render } = await import("@testing-library/react");
const { NewIn7DaysEntry } = await import("@/components/navbar/new-in-7-days-entry");

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("new in 7 days bell entry", () => {
	test("links to the preset library filter and shows the count supplied by the server", () => {
		const view = render(<NewIn7DaysEntry libraryId="lib-1" libraryType="movies" count={7} />);

		expect(view.getByRole("link").getAttribute("href")).toBe("/movies/lib-1?newIn7Days=true");
		expect(view.getByText("New in 7 days")).not.toBeNull();
		expect(view.getByText("7 items")).not.toBeNull();
	});

	test("series libraries use the series route", () => {
		const view = render(<NewIn7DaysEntry libraryId="lib-2" libraryType="tv_shows" count={undefined} />);

		expect(view.getByRole("link").getAttribute("href")).toBe("/series/lib-2?newIn7Days=true");
		expect(view.queryByText(ITEMS_TEXT)).toBeNull();
	});
});
