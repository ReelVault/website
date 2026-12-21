import { afterAll } from "bun:test";

import { Window } from "happy-dom";

/**
 * Browser-like document for the component tests in this folder. UI test files share one process,
 * so the DOM is reference counted: the first `ensureDom` installs it and the last `unregisterDom`
 * removes it. Only globals that Bun does not already provide are installed, and exactly those are
 * restored on teardown. The tests query the rendered tree through what `render` returns, never
 * through the global `screen`, so the order of imports does not matter.
 */

const globals = globalThis as unknown as Record<string, unknown>;
let installed: Array<{ key: string; descriptor: PropertyDescriptor | undefined }> = [];
let refs = 0;
let teardownToken = 0;

export function ensureDom(): void {
	// `details-seasons.test.tsx` calls `ensureDom()` twice but unregisters once; the DOM then stays
	// installed for the rest of the process. That is acceptable and safer than tearing down a DOM
	// another file still uses.
	if (refs++ > 0) return;

	// The previous owner's teardown is still pending (see unregisterDom): cancel it and reuse the
	// DOM that is already installed instead of layering a second Window over the same globals.
	teardownToken++;
	if (installed.length > 0) return;

	const window = new Window({ url: "http://localhost/" });
	// Bun 1.5 fake timers patch only the runtime globals, not happy-dom's bound timers.
	// In a browser window === globalThis, so expose the live global timer functions
	// on the test window instead of the stale native copies.
	for (const key of ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] as const) {
		Object.defineProperty(window, key, { get: () => globals[key], configurable: true });
	}
	const source = window as unknown as Record<string, unknown>;
	const install = (key: string) => {
		// Some root-level tests restore `globalThis.window`/`localStorage` to `undefined`,
		// leaving the property present but unusable. Treat that as missing, but never
		// overwrite a non-configurable global the runtime owns.
		const descriptor = Object.getOwnPropertyDescriptor(globals, key);
		if (descriptor?.configurable === false || globals[key] !== undefined) return;
		installed.push({ key, descriptor });
		Object.defineProperty(globals, key, {
			value: source[key],
			configurable: true,
			writable: true,
			enumerable: descriptor?.enumerable ?? true,
		});
	};
	for (const key of Object.getOwnPropertyNames(window)) install(key);
	for (const key of ["window", "document", "navigator"]) install(key);
}

/**
 * Registers the shared flush + teardown for a UI test file. Call once, alongside
 * the file's `ensureDom()` call. Optional teardown (mock restores, fetch restores)
 * runs after the flush and before the browser-like globals are removed.
 */
export function registerDomSuite(teardown?: () => void | Promise<void>): void {
	afterAll(async () => {
		// Let React's scheduler finish queued work before the globals go away.
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		await teardown?.();
		unregisterDom();
	});
}

export function unregisterDom(): void {
	refs = Math.max(0, refs - 1);
	if (refs > 0) return;

	// React and TanStack Query can leave a 0 ms notification queued when the last test ends.
	// Bun 1.5 no longer fakes `node:timers`, so that timer really runs - removing the
	// browser-like globals first would make it read `window` after teardown. Give the event
	// loop one turn, then remove; a new `ensureDom` in the meantime cancels the removal.
	const token = ++teardownToken;
	setTimeout(() => {
		if (token !== teardownToken || refs > 0) return;

		for (const { key, descriptor } of installed) {
			Reflect.deleteProperty(globals, key);
			if (descriptor) Object.defineProperty(globals, key, descriptor);
		}
		installed = [];
	}, 0);
}
