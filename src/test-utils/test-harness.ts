import { mock } from "bun:test";

import type { ReelVaultClient } from "@reelvault/sdk/client";
import { createElement, type ReactNode } from "react";

/**
 * Shared test setup for the UI suite. Module mocks are process-wide, so callers
 * keep their own `mock.restore()` teardown; these helpers only remove the
 * copy-pasted setup, never the cleanup.
 */

export interface TestLinkProps {
	to: string;
	params?: Record<string, string | undefined>;
	search?: Record<string, unknown>;
	hash?: string;
	children?: ReactNode;
	[key: string]: unknown;
}

/** One Link stub: builds the href a test can assert from the router props it received. */
export function TestLink({ to, params, search, hash, preloadDelay: _preloadDelay, children, ...props }: TestLinkProps) {
	let href = to;
	for (const [key, value] of Object.entries(params ?? {})) {
		if (value !== undefined) href = href.replace(`$${key}`, value);
	}
	const query = Object.entries(search ?? {})
		.filter((entry): entry is [string, string | number | boolean] => ["string", "number", "boolean"].includes(typeof entry[1]))
		.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
		.join("&");
	if (query) href = `${href}${href.includes("?") ? "&" : "?"}${query}`;
	if (hash) href = `${href}#${hash}`;

	return createElement("a", { href, ...props }, children);
}

/** Mocks the router with the shared Link and any per-file hook overrides. */
export async function mockRouter(overrides: Record<string, unknown> = {}): Promise<void> {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({ ...router, Link: TestLink, ...overrides }));
}

/**
 * Resource clients are class instances. Copying one with object spread drops its
 * prototype, so a partial mock must clone the instance and its prototype before
 * replacing just the method under test.
 */
export function withOverrides<T extends object, O extends object>(instance: T, overrides: O): T & O {
	const clone = Object.create(Reflect.getPrototypeOf(instance)) as T & O;

	return Object.assign(clone, instance, overrides);
}

export type ClientResourceOverrides = { [K in keyof ReelVaultClient]?: object };

/** Replaces one or more SDK resource methods while preserving the client prototype. */
export async function mockClientResource(overrides: ClientResourceOverrides): Promise<void> {
	const realClient = await import("@/client/client");
	const client = realClient.reelvault;
	const resourceOverrides: Record<string, object> = {};
	for (const [key, value] of Object.entries(overrides)) {
		const base = client[key as keyof ReelVaultClient];
		if (typeof base === "object") resourceOverrides[key] = withOverrides(base, value);
	}

	await mock.module("@/client/client", () => ({ ...realClient, reelvault: withOverrides(client, resourceOverrides) }));
}
