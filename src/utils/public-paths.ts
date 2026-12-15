/**
 * Routes reachable only without a session. Data hooks that would only produce
 * 401 noise there (current user, plugin UI manifest) skip fetching on them.
 * `/quick-connect` also serves signed-in visitors, so the shell probes the
 * session there and gates its features on the actual answer.
 */
export function isPublicNoSessionPath(pathname: string): boolean {
	return pathname === "/setup" || pathname === "/auth/login" || pathname === "/auth/register";
}
