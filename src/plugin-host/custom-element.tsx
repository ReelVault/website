import type { PluginUiContext } from "@reelvault/sdk/plugin";
import { createElement, useEffect, useState } from "react";

import { detach } from "@/lib/detach";
import { importWithTimeout } from "@/lib/with-timeout";
import { m } from "@/paraglide/messages";
import { lazyTranslateErrorIfCurrent } from "@/utils/translate-error-lazy";

import { usePluginElementHost } from "./use-plugin-element-host";

interface PluginCustomElementProps {
	pluginId: string;
	/** Custom element tag declared by the plugin surface. */
	tag: string;
	/** ESM module URL that registers the element. */
	moduleUrl: string;
	context: PluginUiContext;
	onClose?: (() => void) | undefined;
	className?: string;
}

// Custom-element tags are global and cannot be redefined in one document. Track
// which module URLs (versioned with `?v=`) were imported so a plugin update is
// detected instead of silently reusing the previous implementation. Keyed by
// module, not tag: one module usually defines several tags, and a tag defined by
// an already imported module is current, not stale.
const importedPluginModules = new Map<string, Promise<void>>();

/** Imports the plugin module once, sharing the import between concurrent mounts. */
function importPluginModule(moduleUrl: string, tag: string): Promise<void> {
	const pending = importedPluginModules.get(moduleUrl);
	if (pending) return pending;

	const load = (async (): Promise<void> => {
		try {
			await importWithTimeout(() => import(/* @vite-ignore */ moduleUrl), `plugin ${tag}`);
		} catch (error) {
			// A failed import may be retried by a later mount.
			importedPluginModules.delete(moduleUrl);
			throw error;
		}
	})();
	importedPluginModules.set(moduleUrl, load);

	return load;
}

/** Imports the plugin module and checks that it registered the element it declares. */
async function loadPluginElement(moduleUrl: string, tag: string): Promise<void> {
	await importPluginModule(moduleUrl, tag);
	if (!customElements.get(tag)) throw new Error(`Plugin module did not define the "${tag}" custom element`);
}

interface PluginLoadCallbacks {
	isCurrent: () => boolean;
	onReady: () => void;
	onError: (message: string) => void;
}

// Module scope keeps post-await state writes out of the effect body; the caller
// supplies cancellation-aware callbacks so stale loads cannot apply state.
async function ensurePluginElement(moduleUrl: string, tag: string, callbacks: PluginLoadCallbacks): Promise<void> {
	try {
		if (customElements.get(tag) && !importedPluginModules.has(moduleUrl)) {
			// A different module version already owns this tag. Re-registering
			// throws, and reusing it would show stale UI after a plugin update.
			callbacks.onError(m.components_plugin_reload_required());

			return;
		}

		await loadPluginElement(moduleUrl, tag);
		if (callbacks.isCurrent()) callbacks.onReady();
	} catch (err) {
		if (!callbacks.isCurrent()) return;

		// Only a failed plugin import needs the ~20 KB error-message catalog.
		// A failed catalog load still reports the plugin error and never
		// leaves the element stuck in the loading state.
		const fallback = err instanceof Error && err.message ? err.message : m.plugin_load_failed();
		const message = await lazyTranslateErrorIfCurrent(err, fallback, callbacks.isCurrent);
		if (message !== null && callbacks.isCurrent()) callbacks.onError(message);
	}
}

/**
 * Imports a plugin's ESM module and mounts its custom element inline in the
 * host document. The live host API is assigned as the `reelvaultHost` property;
 * Shadow DOM keeps the plugin's styles isolated while theme tokens inherit.
 */
export function PluginCustomElement({ pluginId, tag, moduleUrl, context, onClose, className }: PluginCustomElementProps) {
	const [state, setState] = useState<"loading" | "ready" | "error">(() =>
		typeof window !== "undefined" && customElements.get(tag) && importedPluginModules.has(moduleUrl) ? "ready" : "loading",
	);
	const [error, setError] = useState<string | null>(null);
	const [element, setElement] = useState<HTMLElement | null>(null);
	const host = usePluginElementHost({ pluginId, context, onClose });

	// A new module version gets a fresh chance (render-phase adjust — React's
	// documented "adjust state when props change" pattern): clear the previous
	// version's error, and fall back to loading when the new module has not
	// registered the tag yet, so a stale message cannot shadow a successful
	// reload. The `reload_required` branch in `ensurePluginElement` still
	// errors when another module owns the tag.
	const loadKey = `${moduleUrl}|${tag}`;
	const [prevLoadKey, setPrevLoadKey] = useState(loadKey);
	if (loadKey !== prevLoadKey) {
		setPrevLoadKey(loadKey);
		setError(null);
		if (!(typeof window !== "undefined" && customElements.get(tag) && importedPluginModules.has(moduleUrl))) setState("loading");
	}

	useEffect(() => {
		const controller = new AbortController();
		const isCurrent = () => !controller.signal.aborted;
		detach(
			ensurePluginElement(moduleUrl, tag, {
				isCurrent,
				onReady: () => {
					setError(null);
					setState("ready");
				},
				onError: (message) => {
					setError(message);
					setState("error");
				},
			}),
		);

		return () => controller.abort();
	}, [moduleUrl, tag]);

	// Hand the live host API to the element whenever either side is (re)created.
	useEffect(() => {
		if (element) Reflect.set(element, "reelvaultHost", host);
	}, [element, host]);

	if (error) {
		return (
			<div className={className} role="alert">
				<p>{error}</p>
				<button type="button" className="text-primary mt-2 underline" onClick={() => window.location.reload()}>
					{m.common_reload_page()}
				</button>
			</div>
		);
	}

	if (state !== "ready") return null;

	return createElement(tag, { className, ref: setElement });
}
