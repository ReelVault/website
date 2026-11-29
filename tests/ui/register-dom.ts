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

export function ensureDom(): void {
	// `details-seasons.test.tsx` calls `ensureDom()` twice but unregisters once; the DOM then stays
	// installed for the rest of the process. That is acceptable and safer than tearing down a DOM
	// another file still uses.
	if (refs++ > 0) return;

	const window = new Window({ url: "http://localhost/" });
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

export function unregisterDom(): void {
	refs = Math.max(0, refs - 1);
	if (refs > 0) return;

	for (const { key, descriptor } of installed) {
		Reflect.deleteProperty(globals, key);
		if (descriptor) Object.defineProperty(globals, key, descriptor);
	}
	installed = [];
}
