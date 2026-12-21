import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A failed refetch must not swap a cached person page (or its filmography)
 * for the full error screen; the error states are only for reads that never
 * produced data.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

interface PersonDataFixture {
	personData: { id: string; name: string } | undefined;
	personMetadataList: Array<{ id: string }>;
	isPersonLoading: boolean;
	isMetadataLoading: boolean;
	personError: Error | null;
	metadataError: Error | null;
	hasMetadataData: boolean;
	refetch: () => Promise<void>;
}

const PERSON = { id: "person-1", name: "Ada Example" };
let fixture: PersonDataFixture = {
	personData: PERSON,
	personMetadataList: [{ id: "title-1" }],
	isPersonLoading: false,
	isMetadataLoading: false,
	personError: null,
	metadataError: null,
	hasMetadataData: true,
	refetch: () => Promise.resolve(),
};

await mock.module("@/client/hooks/use-person-data", () => ({
	usePersonData: () => fixture,
}));

await mock.module("@/hooks/use-page-title", () => ({
	usePageTitle: () => undefined,
}));

function PersonHeroStub() {
	return <div>person hero</div>;
}

function PersonSidebarStub() {
	return <div>person sidebar</div>;
}

function PersonStatsStub() {
	return <div>person stats</div>;
}

function PersonFilmographyListStub() {
	return <div>filmography list</div>;
}

await mock.module("@/pages/web/person/components/person-hero", () => ({ PersonHero: PersonHeroStub }));
await mock.module("@/pages/web/person/components/person-sidebar", () => ({ PersonSidebar: PersonSidebarStub }));
await mock.module("@/pages/web/person/components/person-stats", () => ({ PersonStats: PersonStatsStub }));
await mock.module("@/pages/web/person/components/person-filmography-list", () => ({
	PersonFilmographyList: PersonFilmographyListStub,
}));
await mock.module("@/pages/web/person/components/person-page-skeleton", () => ({
	PersonPageSkeleton: () => null,
	PersonFilmographySkeleton: () => null,
}));

const { default: PersonByIdPage } = await import("@/pages/web/person/person-page");

const ERROR_TITLE = "Could not fetch information about the person.";

afterEach(() => {
	cleanup();
	fixture = {
		personData: PERSON,
		personMetadataList: [{ id: "title-1" }],
		isPersonLoading: false,
		isMetadataLoading: false,
		personError: null,
		metadataError: null,
		hasMetadataData: true,
		refetch: () => Promise.resolve(),
	};
});
registerDomSuite(() => mock.restore());

describe("person page error gates", () => {
	test("a failed person refetch keeps the cached hero, sidebar and filmography", () => {
		fixture.personError = new Error("person refetch failed");

		const view = render(<PersonByIdPage id="person-1" />);

		expect(view.getByText("person hero")).toBeTruthy();
		expect(view.getByText("person sidebar")).toBeTruthy();
		expect(view.getByText("filmography list")).toBeTruthy();
		expect(view.queryByText(ERROR_TITLE)).toBeNull();
	});

	test("a failed filmography refetch keeps the cached stats and list", () => {
		fixture.metadataError = new Error("filmography refetch failed");
		fixture.hasMetadataData = true;

		const view = render(<PersonByIdPage id="person-1" />);

		expect(view.getByText("person stats")).toBeTruthy();
		expect(view.getByText("filmography list")).toBeTruthy();
		expect(view.queryByText(ERROR_TITLE)).toBeNull();
	});

	test("a cold failed person read shows the full error screen", () => {
		fixture.personData = undefined;
		fixture.personError = new Error("person read failed");

		const view = render(<PersonByIdPage id="person-1" />);

		expect(view.getByText(ERROR_TITLE)).toBeTruthy();
		expect(view.queryByText("person hero")).toBeNull();
	});

	test("a cold failed filmography read shows its error state instead of stats", () => {
		fixture.metadataError = new Error("filmography read failed");
		fixture.hasMetadataData = false;
		fixture.personMetadataList = [];

		const view = render(<PersonByIdPage id="person-1" />);

		expect(view.getByText("person hero")).toBeTruthy();
		expect(view.getByText(ERROR_TITLE)).toBeTruthy();
		expect(view.queryByText("person stats")).toBeNull();
	});
});
