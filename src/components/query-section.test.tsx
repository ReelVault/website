import { afterAll, afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** QuerySection is the single pending/error/empty switch: children only see settled data. */

ensureDom();
overwriteGetLocale(() => "en");

const TRY_AGAIN_LINK = /try again/i;
const REFRESH_FAILED_TEXT = /could not refresh/i;

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { QuerySection } = await import("@/components/query-section");

afterEach(() => cleanup());
afterAll(() => unregisterDom());

describe("QuerySection", () => {
	test("pending renders the loading slot, never the fetch-failed state or children", () => {
		const view = render(
			<QuerySection data={undefined} isPending isError errorTitle="Failed">
				{(data) => <p>{data}</p>}
			</QuerySection>,
		);

		expect(view.getByRole("status")).toBeTruthy();
		expect(view.queryByText("Failed")).toBeNull();
	});

	test("pending without a loading slot renders the default skeleton", () => {
		const view = render(
			<QuerySection data={undefined} isPending isError={false}>
				{(data) => <p>{data}</p>}
			</QuerySection>,
		);

		expect(view.getByRole("status", { name: "Loading…" })).toBeTruthy();
		expect(view.container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
	});

	test("error renders the shared error state and retry calls onRetry", () => {
		let retries = 0;
		const view = render(
			<QuerySection
				data={undefined}
				isPending={false}
				isError
				error={new Error("boom")}
				errorTitle="Could not load things."
				onRetry={() => {
					retries += 1;
				}}
			>
				{(data) => <p>{data}</p>}
			</QuerySection>,
		);

		expect(view.getByText("Could not load things.")).toBeTruthy();
		expect(view.queryByRole("status")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: TRY_AGAIN_LINK }));
		expect(retries).toBe(1);
	});

	test("a custom error slot replaces the default error state", () => {
		const view = render(
			<QuerySection data={undefined} isPending={false} isError errorTitle="Default title" errorSlot={<p>Custom error</p>}>
				{(data) => <p>{data}</p>}
			</QuerySection>,
		);

		expect(view.getByText("Custom error")).toBeTruthy();
		expect(view.queryByText("Default title")).toBeNull();
	});

	test("a failed refetch with cached data keeps the content under a refresh-failed note", () => {
		const view = render(
			<QuerySection data="payload" isPending={false} isError errorTitle="Could not load things.">
				{(data) => <p>{`Got ${data}`}</p>}
			</QuerySection>,
		);

		expect(view.getByText("Got payload")).toBeTruthy();
		expect(view.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
		expect(view.queryByText("Could not load things.")).toBeNull();
		// The standing note is a polite status, not an assertive alert: two
		// sections sharing one query must not announce the same failure twice.
		expect(view.getByRole("status")).toBeTruthy();
		expect(view.queryByRole("alert")).toBeNull();
	});

	test("refreshNote={false} keeps the cached content without the note", () => {
		const view = render(
			<QuerySection data="payload" isPending={false} isError refreshNote={false} onRetry={() => undefined}>
				{(data) => <p>{`Got ${data}`}</p>}
			</QuerySection>,
		);

		expect(view.getByText("Got payload")).toBeTruthy();
		expect(view.queryByText(REFRESH_FAILED_TEXT)).toBeNull();
		expect(view.queryByRole("status")).toBeNull();
		expect(view.queryByRole("button", { name: TRY_AGAIN_LINK })).toBeNull();
	});

	test("a failed refetch keeps the empty state for an empty cached answer and retries from the note", () => {
		let retries = 0;
		const view = render(
			<QuerySection
				data={[]}
				isPending={false}
				isError
				isEmpty={(rows) => rows.length === 0}
				empty={<p>Nothing here</p>}
				errorTitle="Could not load things."
				onRetry={() => {
					retries += 1;
				}}
			>
				{(rows) => <p>{rows.length} rows</p>}
			</QuerySection>,
		);

		expect(view.getByText("Nothing here")).toBeTruthy();
		expect(view.getByText(REFRESH_FAILED_TEXT)).toBeTruthy();
		expect(view.queryByText("Could not load things.")).toBeNull();

		const retryButton = view.getByRole("button", { name: TRY_AGAIN_LINK });
		// The live region holds only the note text, never the interactive retry.
		expect(view.getByRole("status").contains(retryButton)).toBe(false);

		fireEvent.click(retryButton);
		expect(retries).toBe(1);
	});

	test("an empty result renders the empty slot instead of children", () => {
		const view = render(
			<QuerySection data={[]} isPending={false} isError={false} isEmpty={(rows) => rows.length === 0} empty={<p>Nothing here</p>}>
				{(rows) => <p>{rows.length} rows</p>}
			</QuerySection>,
		);

		expect(view.getByText("Nothing here")).toBeTruthy();
	});

	test("settled data reaches children and no placeholder state renders", () => {
		const view = render(
			<QuerySection data="payload" isPending={false} isError={false} loading={<p>Loading slot</p>} empty={<p>Empty slot</p>}>
				{(data) => <p>{`Got ${data}`}</p>}
			</QuerySection>,
		);

		expect(view.getByText("Got payload")).toBeTruthy();
		expect(view.queryByText("Loading slot")).toBeNull();
		expect(view.queryByText("Empty slot")).toBeNull();
	});

	test("undefined data outside pending/error renders nothing by default", () => {
		const view = render(
			<QuerySection data={undefined} isPending={false} isError={false}>
				{(data: string) => <p>{data}</p>}
			</QuerySection>,
		);

		expect(view.container.textContent).toBe("");
	});
});
