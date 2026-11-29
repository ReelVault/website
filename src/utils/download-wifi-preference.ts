const WIFI_ONLY_STORAGE_KEY = "reelvault:web:downloads:wifiOnly";

/** Local display preference: the server does not expose a Wi-Fi-only transfer policy yet. */
export function readDownloadWifiOnly(): boolean {
	return localStorage.getItem(WIFI_ONLY_STORAGE_KEY) === "true";
}

export function saveDownloadWifiOnly(enabled: boolean): void {
	localStorage.setItem(WIFI_ONLY_STORAGE_KEY, String(enabled));
}
