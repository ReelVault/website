interface AdminUserLike {
	role?: string | null;
}

/**
 * Legacy helper for callers that already hold a user object. New code must use
 * `useViewer()` and its `hasPermission("admin.access")` instead — authorization
 * belongs to the server-owned viewer, not to a client-side role check.
 */
export function isAdminUser(user: AdminUserLike | null | undefined) {
	return user?.role === "admin";
}
