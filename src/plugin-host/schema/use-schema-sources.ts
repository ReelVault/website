import type { PluginSchemaDataSource, PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { reelvault } from "@/client/client";
import { pluginKeys } from "@/client/utils/query-keys";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { lazyTranslateError } from "@/utils/translate-error-lazy";

import { resolveTemplate, type SchemaScope, toStringRecord } from "./binding";
import { collectSchemaDefaults } from "./schema-defaults";

/** A data source with its templates resolved against one scope snapshot. */
interface ResolvedSourceSpec {
	path: string;
	query: Record<string, string> | undefined;
}

/** Resolves one source's path/query templates against `scope` (the same resolution the loader always used). */
function resolveSourceSpec(source: PluginSchemaDataSource, scope: SchemaScope): ResolvedSourceSpec {
	return {
		path: String(resolveTemplate(source.path, scope)),
		query: toStringRecord(resolveTemplate(source.query ?? {}, scope)),
	};
}

/** Resolves every declared source of a surface against `scope`. */
function resolveSourceSpecs(schema: PluginUiSchemaSurface, scope: SchemaScope): Record<string, ResolvedSourceSpec> {
	const resolved: Record<string, ResolvedSourceSpec> = {};
	for (const [name, source] of Object.entries(schema.data ?? {})) resolved[name] = resolveSourceSpec(source, scope);

	return resolved;
}

/** Structural equality of two resolved specs (query key order follows the declared template). */
function sourceSpecsEqual(left: ResolvedSourceSpec, right: ResolvedSourceSpec): boolean {
	return left.path === right.path && JSON.stringify(left.query ?? {}) === JSON.stringify(right.query ?? {});
}

/** `local`: explicit refresh action. `declared`: a mutation's named refresh list. `all`: a mutation without one. */
export type SchemaSourceRefreshMode = "local" | "declared" | "all";

export type RefreshSchemaSources = (scope: SchemaScope, requested: string[] | undefined, mode: SchemaSourceRefreshMode) => void;

export interface SchemaSources {
	dataValues: Record<string, unknown>;
	dataErrors: Record<string, string>;
	dataLoading: boolean;
	/**
	 * Changes exactly when a resolved spec or a source's cached data version
	 * (`dataUpdatedAt`) changes — the trigger for late `{{data.*}}` default
	 * merges in `useSchemaForm`, replacing a serialized copy of the data.
	 */
	dataStamp: string;
	refreshSources: RefreshSchemaSources;
}

export function useSchemaSources(pluginId: string, schema: PluginUiSchemaSurface, context: SchemaScope["context"]): SchemaSources {
	const queryClient = useQueryClient();

	// The surface is keyed by plugin, so its schema is fixed per mount. Sources are
	// resolved against this snapshot (mount scope, re-resolved only on refresh):
	// editing a form field must not refetch a form-parameterized source — the
	// plugins' explicit `refresh` actions drive that, as before.
	const [resolvedSources, setResolvedSources] = useState<Record<string, ResolvedSourceSpec>>(() => {
		const form = collectSchemaDefaults(schema.body, { form: {}, data: {}, context });

		return resolveSourceSpecs(schema, { form, data: {}, context });
	});

	const declaredSources = Object.entries(schema.data ?? {});
	const allSourceNames = declaredSources.map(([name]) => name);

	// Each source is one cached query keyed by its resolved endpoint, so surfaces
	// reading the same source share one request and a reopened dialog reuses the
	// cache until it goes stale or a mutation invalidates it. The query fn throws
	// the already-translated message: the surface contract is the `dataErrors`
	// string, and a superseded key's error lands in its own (unobserved) entry.
	const queries = useQueries({
		queries: declaredSources.map(([name, declared]) => {
			const spec = resolvedSources[name] ?? resolveSourceSpec(declared, { form: {}, data: {}, context });

			return {
				queryKey: pluginKeys.schemaSource(pluginId, spec.path, spec.query ?? {}),
				queryFn: async () => {
					try {
						// A plugin route with an empty body resolves `undefined`, which
						// React Query rejects as cache data — normalize it to `null`.
						const result = await reelvault.plugins.call(pluginId, spec.path, spec.query ? { query: spec.query } : undefined);

						return result ?? null;
					} catch (error) {
						throw new Error(await lazyTranslateError(error, m.plugins_schema_load_failed()), { cause: error });
					}
				},
				// One attempt, as the hand-rolled loader made: the surface shows the
				// error instead of silently retrying behind the spinner.
				retry: false,
				staleTime: 60_000,
			};
		}),
	});

	const dataValues: Record<string, unknown> = {};
	const dataErrors: Record<string, string> = {};
	declaredSources.forEach(([name], index) => {
		const query = queries[index];
		if (query?.data !== undefined) dataValues[name] = query.data;
		if (query?.error) dataErrors[name] = query.error instanceof Error ? query.error.message : m.plugins_schema_load_failed();
	});
	// Any in-flight source read (first load or refresh refetch) shows the spinner.
	const dataLoading = queries.some((query) => query.isFetching);

	// Per-source spec + cache version: changes when a refresh re-resolves a spec
	// (even onto a cached variant) or when any source's data is (re)fetched.
	const dataStamp = declaredSources
		.map(([name, declared], index) => {
			const spec = resolvedSources[name] ?? resolveSourceSpec(declared, { form: {}, data: {}, context });

			return `${spec.path}?${JSON.stringify(spec.query ?? {})}@${queries[index]?.dataUpdatedAt ?? 0}`;
		})
		.join("|");

	/**
	 * Re-resolves the named sources (or every source when none are named) against
	 * `scope` and stores the new snapshot. A changed spec fetches under its new key
	 * on the next render; an unchanged spec is force-refetched by invalidating its
	 * path. Modes: `local` (explicit refresh action — unchanged paths of this
	 * surface only), `declared` (a mutation's named refresh list — the previous
	 * and re-resolved paths of every named source go stale, so sibling surfaces
	 * holding another query variant of a named path refetch too; names this
	 * surface does not declare belong to siblings and cannot be mapped to a
	 * path here, so the plugin's sources go stale as a whole), `all` (a mutation
	 * without a refresh list — the plugin's sources go stale).
	 *
	 * Previous specs come from this render's snapshot and the merge is a
	 * functional update, so queued refreshes cannot overwrite each other; the
	 * invalidation sets are path-level, which absorbs a snapshot that predates
	 * an intermediate same-tick re-resolution.
	 */
	const refreshSources: RefreshSchemaSources = (scope, requested, mode) => {
		const declared = schema.data;
		if (!declared) return;

		const names = requested && requested.length > 0 ? requested : allSourceNames;
		const specs: Record<string, ResolvedSourceSpec> = {};
		const unchangedPaths = new Set<string>();
		const declaredPaths = new Set<string>();
		let hasUnknown = false;
		for (const name of names) {
			const source = declared[name];
			if (!source) {
				hasUnknown = true;
				continue;
			}

			const spec = resolveSourceSpec(source, scope);
			specs[name] = spec;
			const previous = resolvedSources[name];
			if (previous && sourceSpecsEqual(previous, spec)) unchangedPaths.add(spec.path);
			declaredPaths.add(spec.path);
			if (previous) declaredPaths.add(previous.path);
		}

		if (Object.keys(specs).length > 0) {
			setResolvedSources((previousSpecs) => ({ ...previousSpecs, ...specs }));
		}

		if (mode === "all" || (mode === "declared" && hasUnknown)) {
			detach(queryClient.invalidateQueries({ queryKey: pluginKeys.schemaSourceAll(pluginId) }));

			return;
		}

		const paths = mode === "declared" ? declaredPaths : unchangedPaths;
		if (paths.size > 0) {
			detach(
				Promise.all([...paths].map((path) => queryClient.invalidateQueries({ queryKey: pluginKeys.schemaSourcePath(pluginId, path) }))),
			);
		}
	};

	return { dataValues, dataErrors, dataLoading, dataStamp, refreshSources };
}
