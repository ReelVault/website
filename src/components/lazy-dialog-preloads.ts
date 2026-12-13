// Intent warmers for the lazy dialogs in `lazy-dialogs.tsx` (player-chrome
// precedent): module-level thunks fetch+parse a dialog chunk on trigger
// hover/focus so the click itself does not wait on it. The module loader
// dedupes against the lazy factories.
export const preloadIdentifyDialog = () => import("@/components/identify-dialog");
export const preloadOfflineDownloadDialog = () => import("@/components/offline-download-dialog");
export const preloadReassignMediaFileDialog = () => import("@/components/reassign-media-file-dialog");
