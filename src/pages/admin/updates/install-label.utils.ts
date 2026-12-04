import { m } from "@/paraglide/messages";

/**
 * The install button's label. "Up to date" needs a known release and a reported installed version, so it is never shown
 * for an installed version the server did not report.
 */
export function installLabelText(
	updateAvailable: boolean,
	hasLatest: boolean,
	version: string | undefined,
	installedVersion: string | null | undefined,
): string {
	if (updateAvailable) return m.admin_updates_install({ version: version ?? "" });

	if (!hasLatest) return m.admin_updates_release_unavailable();

	if (!installedVersion) return m.admin_updates_installed_version_unknown();

	return m.admin_updates_up_to_date();
}
