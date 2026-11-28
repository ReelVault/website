/**
 * Bun's `mock.module` registrations are shared by every test file in a run, so
 * files that mock `useCurrentUser` point at the same mutable value instead of
 * overriding each other.
 */
export const currentProfileState: { profile: { kids?: boolean } | null } = { profile: null };
