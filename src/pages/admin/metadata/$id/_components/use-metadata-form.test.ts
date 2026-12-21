import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { toast } from "@/utils/toast-facade";

/**
 * The metadata editor is not a `<form>`, so the save path itself must refuse
 * negative and non-finite budget/revenue amounts before any mutation fires.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, renderHook } = await import("@testing-library/react");
const { useMetadataForm } = await import("@/pages/admin/metadata/$id/_components/use-metadata-form");

type MetadataParam = Parameters<typeof useMetadataForm>[0];
type MutationParam = Parameters<typeof useMetadataForm>[1];

const metadata = {
	title: "A title",
	originalTitle: null,
	tagline: null,
	status: null,
	releaseDate: "",
	overview: null,
	configuration: {
		stableKey: "title-key",
		primaryProviderId: null,
		sortTitle: null,
		numberingMode: null,
		budget: null,
		revenue: null,
		popularity: 0,
		matchScore: null,
		hasMissingTranslation: false,
	},
} as unknown as MetadataParam;

afterEach(() => {
	cleanup();
	mock.restore();
});

afterAll(() => {
	unregisterDom();
});

function renderForm() {
	const mutateAsync = mock((_body: Record<string, unknown>) => Promise.resolve(undefined));
	const mutation = { mutateAsync } as unknown as MutationParam;
	const view = renderHook(() => useMetadataForm(metadata, mutation));

	return { ...view, mutateAsync };
}

async function saveWith(field: "budget" | "revenue", value: string) {
	const errors = spyOn(toast, "error").mockImplementation(() => undefined);
	const { result, mutateAsync } = renderForm();

	act(() => result.current.setField(field, value));
	await act(async () => {
		await result.current.handleSave();
	});

	return { errors, mutateAsync, result };
}

describe("useMetadataForm financial amounts", () => {
	test("a negative budget is refused before the mutation and reported on the field", async () => {
		const { errors, mutateAsync, result } = await saveWith("budget", "-100");

		expect(mutateAsync).not.toHaveBeenCalled();
		expect(errors).toHaveBeenCalledWith("Budget and revenue must be zero or greater.");
		expect(result.current.fieldErrors.budget).toBe("Budget and revenue must be zero or greater.");
		expect(result.current.fieldErrors.revenue).toBeUndefined();
	});

	test("a missing title or release date reports inline field errors and editing clears them", async () => {
		const errors = spyOn(toast, "error").mockImplementation(() => undefined);
		const { result, mutateAsync } = renderForm();

		act(() => result.current.setField("title", "  "));
		act(() => result.current.setField("releaseDate", "2024-01-01"));
		await act(async () => {
			await result.current.handleSave();
		});

		expect(mutateAsync).not.toHaveBeenCalled();
		expect(errors).toHaveBeenCalledWith("The title and release date are required.");
		expect(result.current.fieldErrors.title).toBe("Enter a title.");

		act(() => result.current.setField("title", "A title"));
		expect(result.current.fieldErrors.title).toBeUndefined();
	});

	test("an emptied seeded release date reports its inline error", async () => {
		const seeded = { ...metadata, releaseDate: "2020-01-01" } as unknown as MetadataParam;
		const mutateAsync = mock((_body: Record<string, unknown>) => Promise.resolve(undefined));
		const mutation = { mutateAsync } as unknown as MutationParam;
		const { result } = renderHook(() => useMetadataForm(seeded, mutation));
		const errors = spyOn(toast, "error").mockImplementation(() => undefined);

		act(() => result.current.setField("releaseDate", ""));
		await act(async () => {
			await result.current.handleSave();
		});

		expect(mutateAsync).not.toHaveBeenCalled();
		expect(errors).toHaveBeenCalledWith("The title and release date are required.");
		expect(result.current.fieldErrors.releaseDate).toBe("Enter a release date.");
	});

	test("a non-finite revenue is refused before the mutation", async () => {
		const { mutateAsync } = await saveWith("revenue", "1e999");

		expect(mutateAsync).not.toHaveBeenCalled();
	});

	test("a valid budget saves as a number", async () => {
		const { mutateAsync } = await saveWith("budget", "2500");

		expect(mutateAsync).toHaveBeenCalledTimes(1);
		expect(mutateAsync.mock.calls[0]?.[0]).toMatchObject({ budget: 2500, revenue: null });
	});

	test("a save that never touches the locks omits lockedFields, so existing server locks survive", async () => {
		const { result, mutateAsync } = renderForm();

		await act(async () => {
			await result.current.handleSave();
		});

		expect(mutateAsync).toHaveBeenCalledTimes(1);
		expect(mutateAsync.mock.calls[0]?.[0]).not.toHaveProperty("lockedFields");
	});

	test("changing a lock sends the edited lock set", async () => {
		const { result, mutateAsync } = renderForm();

		act(() => result.current.toggleFieldLock("title"));
		await act(async () => {
			await result.current.handleSave();
		});

		expect(mutateAsync.mock.calls[0]?.[0]).toMatchObject({ lockedFields: ["title"] });
	});
});
