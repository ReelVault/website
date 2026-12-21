import type { PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import { useEffect, useRef, useState } from "react";

import type { SchemaContext } from "./binding";
import { collectSchemaDefaults, mergeSchemaDefaults } from "./schema-defaults";

export interface SchemaForm {
	formValues: Record<string, unknown>;
	setField: (name: string, value: unknown) => void;
}

/**
 * Form values and schema defaults. `dataStamp` (from `useSchemaSources`)
 * changes exactly when the resolved source data may have changed, so late
 * `{{data.*}}` defaults merge on that stamp — no serialized copy of the data.
 */
export function useSchemaForm(
	schema: PluginUiSchemaSurface,
	context: SchemaContext,
	dataValues: Record<string, unknown>,
	dataStamp: string,
): SchemaForm {
	const [formValues, setFormValues] = useState<Record<string, unknown>>(() =>
		collectSchemaDefaults(schema.body, { form: {}, data: {}, context }),
	);
	/** Fields the user edited — data-driven defaults must never overwrite them. */
	const touchedFieldsRef = useRef<Set<string>>(new Set());

	const setField = (name: string, value: unknown): void => {
		touchedFieldsRef.current.add(name);
		setFormValues((previous) => ({ ...previous, [name]: value }));
	};

	// Defaults referencing `{{data.*}}` cannot resolve at mount; fill them for
	// untouched fields whenever the source data arrives. The stamp guard makes
	// the merge run only when the body or the source data changed (the effect
	// lists every value it reads, so it fires per commit but returns here);
	// the merge returns the previous form object unchanged when no default
	// moved, so React bails out instead of looping.
	const appliedRef = useRef<{ body: PluginUiSchemaSurface["body"]; stamp: string } | null>(null);
	useEffect(() => {
		const applied = appliedRef.current;
		if (applied?.body === schema.body && applied.stamp === dataStamp) return;

		appliedRef.current = { body: schema.body, stamp: dataStamp };
		setFormValues((previous) =>
			mergeSchemaDefaults(schema.body, previous, { form: previous, data: dataValues, context }, touchedFieldsRef.current),
		);
	}, [schema.body, dataValues, context, dataStamp]);

	return { formValues, setField };
}
