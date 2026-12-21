import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { useAdminPeople } from "@/client/hooks/use-admin-people";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The selection checkbox sits outside the profile link, so it must carry its
 * own accessible name identifying the person — a bare "Select person" is
 * identical on every card.
 */
ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();
await mock.module("@/components/cards/person-card", () => ({ PersonContextMenuContent: () => null }));

const { cleanup, render } = await import("@testing-library/react");
const { PersonCard } = await import("@/pages/admin/people/components/person-card");

type PersonItem = ReturnType<typeof useAdminPeople>["people"][number];

const noop = () => undefined;

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("admin person card selection", () => {
	test("the checkbox is named by the person it selects", () => {
		const person = { id: "person-1", name: "Anna Kowalska", imageId: null } as unknown as PersonItem;
		const view = render(<PersonCard person={person} selected={false} onToggleSelect={noop} onRefresh={noop} onRefreshImage={noop} />);

		expect(view.getByRole("checkbox", { name: "Select person Anna Kowalska" })).toBeTruthy();
		expect(view.queryByRole("checkbox", { name: "Select person" })).toBeNull();
	});
});
