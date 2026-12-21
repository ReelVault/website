import type { PluginSchemaAction, PluginUiSchemaSurface } from "@reelvault/sdk/plugin";

import { m } from "@/paraglide/messages";

import type { SchemaScope } from "./binding";
import { collectSchemaValidation } from "./schema-validation";
import { SCHEMA_VALIDATION_ERROR_KEY, useSchemaActions } from "./use-schema-actions";
import { useSchemaForm } from "./use-schema-form";
import { useSchemaSources } from "./use-schema-sources";

export interface SchemaRuntime {
	scope: SchemaScope;
	dataLoading: boolean;
	dataErrors: Record<string, string>;
	/** Per-field validation messages after a blocked submit; cleared as fields become valid. */
	fieldErrors: Record<string, string>;
	actionPending: boolean;
	setField: (name: string, value: unknown) => void;
	runAction: (action: PluginSchemaAction, scope: SchemaScope) => Promise<void> | void;
}

/** Thin composition: source queries, form defaults, and the action lifecycle. */
export function useSchemaRuntime(
	pluginId: string,
	schema: PluginUiSchemaSurface,
	context: SchemaScope["context"],
	onClose: (() => void) | undefined,
): SchemaRuntime {
	const sources = useSchemaSources(pluginId, schema, context);
	const form = useSchemaForm(schema, context, sources.dataValues, sources.dataStamp);
	const actions = useSchemaActions({
		pluginId,
		schema,
		context,
		formValues: form.formValues,
		onClose,
		refreshSources: sources.refreshSources,
	});

	const scope: SchemaScope = { form: form.formValues, data: sources.dataValues, context };
	const validation = actions.submitAttempted ? collectSchemaValidation(schema.body, scope) : undefined;
	const validationError =
		validation !== undefined && validation.invalidLabels.length > 0
			? m.plugins_schema_invalid_fields({ fields: validation.invalidLabels.join(", ") })
			: undefined;
	const dataErrors =
		validationError !== undefined ? { ...sources.dataErrors, [SCHEMA_VALIDATION_ERROR_KEY]: validationError } : sources.dataErrors;

	return {
		scope,
		dataLoading: sources.dataLoading,
		dataErrors,
		fieldErrors: validation?.fieldErrors ?? {},
		actionPending: actions.actionPending,
		setField: form.setField,
		runAction: actions.runAction,
	};
}
