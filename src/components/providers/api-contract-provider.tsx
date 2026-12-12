import type { BootstrapResponse } from "@reelvault/sdk";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { reelvault } from "@/client/client";
import { viewerKeys } from "@/client/utils/query-keys";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { queryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import { blocksPage, contractVerdictOf } from "@/utils/contract-compatibility";
import { lazyTranslateError } from "@/utils/translate-error-lazy";
import { API_CONTRACT_VERSION } from "./api-contract.utils";

const FRONTEND_BUILD_ID = import.meta.env.VITE_FRONTEND_BUILD_ID ?? "development";
const WAKE_DEBOUNCE_MS = 250;

/** The server speaks a contract this page cannot run against. */
interface ContractBlock {
	serverContract: string;
}

/**
 * Compares the server's API contract with this build. A server ahead of the page, or a contract that cannot be
 * ordered against it, reloads once (a newer bundle may already be on disk) and then blocks. A page that is ahead
 * of the server is not blocked.
 */
/** Applies one contract verdict: reload once for a newer bundle, then block. Shared by the health fetch and the bootstrap seed. */
function applyContractVerdict(serverContract: string | null | undefined, setBlock: (block: ContractBlock | null) => void): void {
	if (!(serverContract && blocksPage(contractVerdictOf(serverContract, API_CONTRACT_VERSION)))) {
		setBlock(null);

		return;
	}

	const reloadKey = `reelvault:api-contract-reload:${FRONTEND_BUILD_ID}:${serverContract}`;
	if (!sessionStorage.getItem(reloadKey)) {
		sessionStorage.setItem(reloadKey, "1");
		window.location.reload();

		return;
	}

	setBlock({ serverContract });
}

async function checkApiContract(inFlight: { current: boolean }, setBlock: (block: ContractBlock | null) => void): Promise<void> {
	try {
		const health = await reelvault.health.check();
		applyContractVerdict(health.apiContractVersion, setBlock);
	} catch {
		// A transient offline state must not block an already compatible player.
	} finally {
		inFlight.current = false;
	}
}

/** The same two SDK calls the Updates page makes for a web UI install, run back to back under one click. */
async function installWebUi(): Promise<void> {
	const preview = await reelvault.admin.previewUpdateInstall("web");
	await reelvault.admin.installUpdate("web", { confirmToken: preview.confirmToken });
}

/** The one way out of a contract block: update the web UI, then load the new bundle. Errors stay on the screen. */
function ContractBlockedScreen({ serverContract }: { serverContract: string }) {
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
			// The toaster is mounted inside this provider, so a toast would not show here.
			setErrorMessage(await lazyTranslateError(error, m.toast_update_install_failed()));
			setIsInstalling(false);
		}
	};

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

export function ApiContractProvider({ children }: { children: ReactNode }) {
	const [block, setBlock] = useState<ContractBlock | null>(null);
	const inFlightRef = useRef(false);
	const wakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		const checkContract = (): void => {
			// Rapid alt-tab / flapping connectivity must not stack health requests.
			if (inFlightRef.current) return;

			inFlightRef.current = true;
			detach(checkApiContract(inFlightRef, setBlock));
		};

		// The root beforeLoad already fetched bootstrap (with the server's
		// contract version) before this shell rendered, on every route except
		// /setup. Seed the mount verdict from that cache entry instead of
		// spending a second request on /health; wake rechecks below still
		// fetch fresh. A bootstrap miss (setup, offline) falls back to health.
		const bootstrap = queryClient.getQueryData<BootstrapResponse>(viewerKeys.bootstrap());
		if (bootstrap) {
			applyContractVerdict(bootstrap.server.apiContractVersion, setBlock);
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
	}, []);

	if (block !== null) return <ContractBlockedScreen serverContract={block.serverContract} />;

	return children;
}
