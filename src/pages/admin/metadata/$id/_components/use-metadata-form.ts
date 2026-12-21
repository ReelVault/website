import { useForm, useSelector } from "@tanstack/react-form";
import { useRef, useState } from "react";

import type { useAdminMetadataEditor } from "@/client/hooks/use-admin-metadata-editor";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import type { MetadataBasicFields, MetadataFormState } from "./types";

export interface MetadataFieldErrors {
	title?: string;
	releaseDate?: string;
	budget?: string;
	revenue?: string;
}

export const ALL_LOCKABLE_FIELDS = [
	"title",
	"sortTitle",
	"originalTitle",
	"overview",
	"tagline",
	"releaseDate",
	"status",
	"budget",
	"revenue",
	"genres",
	"companies",
	"keywords",
	"collections",
	"posters",
	"backdrops",
] as const;

/** A field the editor can lock; every lock toggle names one, so "Lock all" covers them all. */
export type LockableField = (typeof ALL_LOCKABLE_FIELDS)[number];

type MetadataQueryData = NonNullable<ReturnType<typeof useAdminMetadataEditor>["metadataQuery"]["data"]>;
type UpdateMutation = ReturnType<typeof useAdminMetadataEditor>["updateMutation"];

const ISO_DATE_PREFIX_PATTERN = /^\d{4}-\d{2}-\d{2}/;
const YEAR_ONLY_PATTERN = /^\d{4}$/;

/** `<input type="date">` rejects anything but a real YYYY-MM-DD — a provider
 * value like "1994" or "" would silently blank the field and then trip save
 * validation, so normalize the seed before it reaches the form. */
function normalizeReleaseDateSeed(value: string): string {
	if (ISO_DATE_PREFIX_PATTERN.test(value)) return value.slice(0, 10);

	if (YEAR_ONLY_PATTERN.test(value)) return `${value}-01-01`;

	return "";
}

/**
 * Form seed built straight from the loaded metadata. `useForm` treats this as
 * the baseline: because the same object shape is passed on every render,
 * `formApi.update` sees no diff and never overwrites in-progress edits. The
 * by-id response carries no `lockedFields`, so every lock starts untoggled;
 * a save that never touched a lock omits `lockedFields` entirely, so the
 * server keeps the locks it already has instead of clearing them.
 */
export function seedFromMetadata(metadata: MetadataQueryData): {
	basic: MetadataBasicFields;
	overview: string;
	lockedFields: string[];
} {
	const configuration = metadata.configuration;

	return {
		basic: {
			title: metadata.title,
			sortTitle: configuration?.sortTitle ?? "",
			numberingMode: configuration?.numberingMode ?? "",
			originalTitle: metadata.originalTitle ?? "",
			tagline: metadata.tagline ?? "",
			status: metadata.status ?? "",
			releaseDate: normalizeReleaseDateSeed(metadata.releaseDate),
			budget: configuration?.budget?.toString() ?? "",
			revenue: configuration?.revenue?.toString() ?? "",
		},
		overview: metadata.overview ?? "",
		lockedFields: [],
	};
}

function toNumberingMode(value: string): "absolute" | "seasonal" | null {
	if (value === "absolute") return "absolute";

	if (value === "seasonal") return "seasonal";

	return null;
}

/**
 * Form state on TanStack Form (T5 pilot). Public API unchanged for the sections.
 * The editor mounts this hook only once the metadata is loaded (the page gates
 * on the query), so the form starts seeded — no async `reset` effect.
 * Slicing: three separate `useSelector` selectors — editing `overview` changes the identity
 * of `overview` only, so the basic/lockedFields sections do not re-render (React Compiler
 * compares props per section).
 */
export function useMetadataForm(metadata: MetadataQueryData, updateMutation: UpdateMutation) {
	const form = useForm({
		defaultValues: seedFromMetadata(metadata),
	});

	// Per-slice selectors keep the editing isolation the useState slices provided.
	// The seed always starts with no locks (the by-id response sends none), so
	// only an explicit toggle marks the set as user-edited and worth sending.
	const lockedFieldsTouchedRef = useRef(false);

	const basic = useSelector(form.store, (state) => state.values.basic);
	const overview = useSelector(form.store, (state) => state.values.overview);
	const lockedFields = useSelector(form.store, (state) => state.values.lockedFields);
	const [fieldErrors, setFieldErrors] = useState<MetadataFieldErrors>({});

	const clearFieldError = (field: string) => {
		if (!(field in fieldErrors)) return;
		setFieldErrors((current) => ({ ...current, [field]: undefined }));
	};

	const setField = (field: keyof MetadataFormState, value: string) => {
		if (field !== "lockedFields") clearFieldError(field);
		if (field === "overview") {
			form.setFieldValue("overview", value);

			return;
		}

		if (field === "lockedFields") return;

		form.setFieldValue(`basic.${field}`, value);
	};

	const toggleFieldLock = (field: string) => {
		lockedFieldsTouchedRef.current = true;
		const current = form.state.values.lockedFields;
		const isLocked = current.includes(field);
		form.setFieldValue("lockedFields", isLocked ? current.filter((f) => f !== field) : [...current, field]);
	};

	const handleLockAll = () => {
		lockedFieldsTouchedRef.current = true;
		form.setFieldValue("lockedFields", [...ALL_LOCKABLE_FIELDS]);
	};

	const handleUnlockAll = () => {
		lockedFieldsTouchedRef.current = true;
		form.setFieldValue("lockedFields", []);
	};

	const handleSave = async () => {
		// An empty date is only an error when the user created it — a record that
		// never had one stays savable (the server accepts an empty string).
		const releaseDateUnchanged = basic.releaseDate === normalizeReleaseDateSeed(metadata.releaseDate);
		const titleMissing = !basic.title.trim();
		const releaseDateMissing = !(basic.releaseDate || releaseDateUnchanged);
		const budget = basic.budget ? Number(basic.budget) : null;
		const revenue = basic.revenue ? Number(basic.revenue) : null;
		const invalidBudget = budget !== null && (!Number.isFinite(budget) || budget < 0);
		const invalidRevenue = revenue !== null && (!Number.isFinite(revenue) || revenue < 0);
		const errors: MetadataFieldErrors = {
			...(titleMissing ? { title: m.admin_metadata_title_missing() } : {}),
			...(releaseDateMissing ? { releaseDate: m.admin_metadata_release_date_missing() } : {}),
			...(invalidBudget ? { budget: m.admin_metadata_amounts_non_negative() } : {}),
			...(invalidRevenue ? { revenue: m.admin_metadata_amounts_non_negative() } : {}),
		};

		if (titleMissing || releaseDateMissing) {
			setFieldErrors(errors);
			toast.error(m.admin_metadata_title_date_required());

			return;
		}

		// The editor is not a <form>, so native number constraints never run:
		// reject negative or non-finite amounts here instead of letting the
		// server refuse them with a generic failure toast.
		if (invalidBudget || invalidRevenue) {
			setFieldErrors(errors);
			toast.error(m.admin_metadata_amounts_non_negative());

			return;
		}
		setFieldErrors({});

		await updateMutation.mutateAsync({
			title: basic.title.trim(),
			// Explicit null clears the override — empty string would sort as "".
			sortTitle: basic.sortTitle.trim() || null,
			// Explicit null clears the override.
			numberingMode: toNumberingMode(basic.numberingMode),
			// An emptied field is sent as null so the server clears it (undefined would keep the old value).
			originalTitle: basic.originalTitle.trim() || null,
			overview: overview.trim() || null,
			tagline: basic.tagline.trim() || null,
			status: basic.status.trim() || null,
			releaseDate: basic.releaseDate,
			budget,
			revenue,
			// Untouched locks stay off the payload: the server treats a sent
			// list as authoritative, so `[]` here would silently clear every
			// lock the title already has.
			...(lockedFieldsTouchedRef.current ? { lockedFields } : {}),
		});
	};

	return {
		basic,
		overview,
		lockedFields,
		fieldErrors,
		setField,
		toggleFieldLock,
		handleLockAll,
		handleUnlockAll,
		handleSave,
	};
}
