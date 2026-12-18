/**
 * Runtime-cache predicate for the PWA service worker: only this app's own
 * content-hashed `/assets/` chunks may be cached for a year. Plugin UI bundles
 * live under `/v1/plugins/ui/.../assets/` and other origins can use `/assets/`
 * too; pinning those would serve stale code past updates.
 *
 * Workbox serializes this function into the generated service worker, so it
 * must stay self-contained: only browser globals such as `self` may be
 * referenced, never module imports or outer constants. The first parameter is
 * Workbox's route-match object (`{ url }`).
 */
export function isSameOriginAppAsset({ url }: { url: URL }, appOrigin: string = self.location.origin): boolean {
	return url.origin === appOrigin && url.pathname.startsWith("/assets/");
}
