import type { ServerInfo } from "@reelvault/sdk";
import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { reelvault } from "@/client/client";
import { useIsAdmin } from "@/client/hooks/use-current-profile";
import { serverQueryOptions } from "@/client/hooks/use-viewer";
import { viewerKeys } from "@/client/utils/query-keys";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { blocksPage, compareContractVersions, contractVerdictOf } from "@/utils/contract-compatibility";
import { lazyTranslateError } from "@/utils/translate-error-lazy";
import { API_CONTRACT_VERSION } from "./api-contract.utils";

const FRONTEND_BUILD_ID = import.meta.env.VITE_FRONTEND_BUILD_ID ?? "development";
const WAKE_DEBOUNCE_MS = 250;

/**
 * What the server's contract means for this page. `newer` is a server ahead of the page: the page keeps working
 * behind a banner. `blocked` is a server that no longer serves a page this old (`minWebVersion`).
 */
type ContractState = { kind: "newer"; serverContract: string } | { kind: "blocked"; serverContract: string };

/** True only when the server states a minimum contract this page is older than; an unreadable minimum blocks nothing. */
function isBelowServerMinimum(minWebVersion: string): boolean {
	return compareContractVersions(minWebVersion, API_CONTRACT_VERSION) === "server_newer";
}

/**
 * Reads `GET /server` and compares its contract with this build. A server ahead of the page reloads once (a newer
 * bundle may already be on disk) and then shows a banner. Only a server whose `minWebVersion` is newer than this
 * page blocks it. A page that is ahead of the server is not touched.
 */
function applyContractVerdict(
	server: Pick<ServerInfo, "apiContractVersion" | "minWebVersion">,
	setState: (state: ContractState | null) => void,
): void {
	const serverContract = server.apiContractVersion;
	if (!(serverContract && blocksPage(contractVerdictOf(serverContract, API_CONTRACT_VERSION)))) {
		setState(null);

		return;
	}

	const reloadKey = `reelvault:api-contract-reload:${FRONTEND_BUILD_ID}:${serverContract}`;
	if (!sessionStorage.getItem(reloadKey)) {
		sessionStorage.setItem(reloadKey, "1");
		window.location.reload();

		return;
	}

	setState({ kind: isBelowServerMinimum(server.minWebVersion) ? "blocked" : "newer", serverContract });
}

async function checkApiContract(
	queryClient: QueryClient,
	inFlight: { current: boolean },
	setState: (state: ContractState | null) => void,
): Promise<void> {
	try {
		// Share the viewer's `/server` cache entry: `query()` reuses a verdict
		// fetched within the viewer stale window (300 s, `serverQueryOptions`)
		// instead of spending a second request on every tab refocus, and joins
		// the in-flight fetch when one is running. No cached data (first load,
		// or load failed) always fetches, so offline-at-load recovery via the
		// wake listeners below is preserved.
		applyContractVerdict(await queryClient.query(serverQueryOptions()), setState);
	} catch {
		// A transient offline state must not block an already compatible player.
	} finally {
		inFlight.current = false;
	}
}

/** The same two SDK calls the Updates page makes for a web UI install, run back to back under one click. */
async function installWebUi(): Promise<void> {
	const preview = await reelvault.admin.settings.previewUpdateInstall("web");
	await reelvault.admin.settings.installUpdate("web", { confirmToken: preview.confirmToken });
}

/** Installs the web UI, then loads the new bundle. Errors stay on the screen: a toast could not show here. */
function useWebUiUpdate() {
	const [isInstalling, setIsInstalling] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	const updateWebUi = async () => {
		setIsInstalling(true);
		setErrorMessage(null);
		try {
			await installWebUi();
			// A page loads its bundle once, so only a new page speaks the server's contract.
			window.location.reload();
		} catch (error) {
			setErrorMessage(await lazyTranslateError(error, m.toast_update_install_failed()));
			setIsInstalling(false);
		}
	};

	return { isInstalling, errorMessage, updateWebUi };
}

/** The one way out of a block: update the web UI. */
function ContractBlockedScreen({ serverContract }: { serverContract: string }) {
	const { isInstalling, errorMessage, updateWebUi } = useWebUiUpdate();

	return (
		<main className="bg-background flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
			<p className="text-muted-foreground max-w-md text-sm leading-relaxed">
				{m.components_contract_server_newer({ webVersion: API_CONTRACT_VERSION, serverVersion: serverContract })}
			</p>
			<AsyncButton
				type="button"
				isPending={isInstalling}
				pendingLabel={m.maintenance_preview_apply_pending()}
				onClick={() => {
					detach(updateWebUi());
				}}
			>
				{m.components_contract_update_web_ui()}
			</AsyncButton>
			{errorMessage !== null && (
				<p role="alert" className="text-destructive max-w-md text-sm">
					{errorMessage}
				</p>
			)}
			<Button type="button" variant="outline" onClick={() => window.location.reload()}>
				{m.common_try_again()}
			</Button>
		</main>
	);
}

/** The page still works, but the server is ahead of it. An administrator can update the web UI from here. */
function ContractNewerBanner({ serverContract }: { serverContract: string }) {
	const isAdmin = useIsAdmin();
	const { isInstalling, errorMessage, updateWebUi } = useWebUiUpdate();

	return (
		<div role="status" className="bg-muted text-muted-foreground flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm">
			<span>{m.components_contract_banner_server_newer({ webVersion: API_CONTRACT_VERSION, serverVersion: serverContract })}</span>
			{isAdmin && (
				<AsyncButton
					type="button"
					size="sm"
					isPending={isInstalling}
					pendingLabel={m.maintenance_preview_apply_pending()}
					onClick={() => {
						detach(updateWebUi());
					}}
				>
					{m.components_contract_update_web_ui()}
				</AsyncButton>
			)}
			{errorMessage !== null && (
				<span role="alert" className="text-destructive">
					{errorMessage}
				</span>
			)}
		</div>
	);
}

export function ApiContractProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient();
	const [state, setState] = useState<ContractState | null>(null);
	const inFlightRef = useRef(false);
	const wakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		const checkContract = (): void => {
			// Rapid alt-tab / flapping connectivity must not stack health requests.
			if (inFlightRef.current) return;

			inFlightRef.current = true;
			detach(checkApiContract(queryClient, inFlightRef, setState));
		};

		// The root beforeLoad already fetched the viewer (which carries the
		// server's contract in its `/server` entry) before this shell rendered,
		// on every route except /setup. Seed the mount verdict from that cache
		// entry instead of spending a second request on /server; a miss
		// (setup, offline) joins the same shared entry via `query()`.
		const server = queryClient.getQueryData<ServerInfo>(viewerKeys.server());
		if (server) {
			applyContractVerdict(server, setState);
		} else {
			checkContract();
		}
		// Re-verify when connectivity returns or the tab becomes active again —
		// otherwise a server that was briefly down at load is never re-checked.
		const onWake = (): void => {
			if (document.visibilityState === "hidden") return;

			if (wakeTimerRef.current) clearTimeout(wakeTimerRef.current);

			wakeTimerRef.current = setTimeout(() => {
				wakeTimerRef.current = null;
				checkContract();
			}, WAKE_DEBOUNCE_MS);
		};
		window.addEventListener("online", onWake);
		window.addEventListener("focus", onWake);

		return () => {
			window.removeEventListener("online", onWake);
			window.removeEventListener("focus", onWake);
			if (wakeTimerRef.current) {
				clearTimeout(wakeTimerRef.current);
				wakeTimerRef.current = null;
			}
		};
	}, [queryClient]);

	if (state?.kind === "blocked") return <ContractBlockedScreen serverContract={state.serverContract} />;
	if (state?.kind === "newer") {
		return (
			<>
				<ContractNewerBanner serverContract={state.serverContract} />
				{children}
			</>
		);
	}

	return children;
}
