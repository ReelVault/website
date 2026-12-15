import type { PluginSchemaAction, PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import type { SchemaScope } from "./binding";
import { SCHEMA_VALIDATION_ERROR_KEY, useSchemaActions } from "./use-schema-actions";
import { useSchemaForm } from "./use-schema-form";
import { useSchemaSources } from "./use-schema-sources";

export interface SchemaRuntime {
	scope: SchemaScope;
	dataLoading: boolean;
	dataErrors: Record<string, string>;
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

	const dataErrors =
		actions.validationError !== undefined
			? { ...sources.dataErrors, [SCHEMA_VALIDATION_ERROR_KEY]: actions.validationError }
			: sources.dataErrors;

	return {
		scope: { form: form.formValues, data: sources.dataValues, context },
		dataLoading: sources.dataLoading,
		dataErrors,
		actionPending: actions.actionPending,
		setField: form.setField,
		runAction: actions.runAction,
	};
}
