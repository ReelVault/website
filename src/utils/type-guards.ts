/** True for a plain object (not null, not an array). */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Newer sections are optional on older servers; keep the runtime fallback without a type cast. */
export function asArray<T>(value: readonly T[] | null | undefined): T[] {
	return value === null || value === undefined ? [] : [...value];
}
