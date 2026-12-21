import { ReelVaultError } from "@reelvault/sdk/client";
import { useEffect, useRef, useState } from "react";

import { reelvault } from "@/client/client";
import { useQuickConnectInitiate } from "@/client/hooks/use-auth";
import { detach, noopCleanup } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_BACKOFF_MS = 30_000;

interface PairingSession {
	code: string;
	secret: string;
	expiresAt: number;
	/** The code ran out, or the server no longer knows it. Polling stops. */
	isExpired: boolean;
	/** The last status check failed. The next answer from the server clears it. */
	pollError: Error | null;
}

interface UseQuickConnectPairingOptions {
	enabled: boolean;
	isUserLoading: boolean;
	hasUser: boolean;
	/** A voucher link in the URL keeps the screen from creating a pairing on its own. */
	urlRedeem?: string;
	onSuccess: () => void;
}

type CheckOutcome = { ok: true; authenticated: boolean } | { ok: false; error: unknown };

function startSession(res: { code: string; secret: string; expiresIn: number }): PairingSession {
	return {
		code: res.code,
		secret: res.secret,
		expiresAt: Date.now() + res.expiresIn * 1000,
		isExpired: false,
		pollError: null,
	};
}

/** The base interval after a success; each consecutive failure doubles the wait up to a cap. */
function nextPollDelay(failures: number): number {
	if (failures === 0) return POLL_INTERVAL_MS;

	return Math.min(POLL_INTERVAL_MS * 2 ** failures, MAX_POLL_BACKOFF_MS);
}

/** A thrown value that is not an Error has no message of its own; the screen then shows its translated fallback. */
function toError(value: unknown): Error {
	return value instanceof Error ? value : new Error(undefined, { cause: value });
}

/** Runs `run` after `delay` ms. The returned function cancels it, if it has not run yet. */
function startTimeout(delay: number, run: () => void): () => void {
	const timer = setTimeout(run, delay);

	return () => clearTimeout(timer);
}

/** One status check as a value, so the poll loop can await it without try/catch. The request starts at once. */
function attemptCheck(secret: string): Promise<CheckOutcome> {
	return reelvault.auth.checkQuickConnect(secret).then(
		(res): CheckOutcome => ({ ok: true, authenticated: res.authenticated }),
		(error: unknown): CheckOutcome => ({ ok: false, error }),
	);
}

export function useQuickConnectPairing({ enabled, isUserLoading, hasUser, urlRedeem, onSuccess }: UseQuickConnectPairingOptions) {
	// `mutate` is stable across renders; the mutation object is not — depending on
	// the object re-ran the mount effect on every render (request loop).
	const { mutate: initiatePairing, isPending, error: initiateError } = useQuickConnectInitiate();
	const onSuccessRef = useRef(onSuccess);
	// Starts a status check at once, for the Try again button. The poll loop sets it while it runs.
	const checkNowRef = useRef<() => void>(noopCleanup);

	useEffect(() => {
		onSuccessRef.current = onSuccess;
	});

	const [session, setSession] = useState<PairingSession | null>(null);
	const hasSession = session !== null;
	const secret = session?.secret ?? "";
	const isExpired = session?.isExpired ?? false;
	const expiresAt = session?.expiresAt ?? 0;

	// The code stops working at expiresAt; from then on the page says so and stops polling.
	useEffect(() => {
		if (expiresAt === 0) return noopCleanup;

		const timer = setTimeout(
			() => {
				setSession((current) => (current === null || current.isExpired ? current : { ...current, isExpired: true }));
			},
			Math.max(0, expiresAt - Date.now()),
		);

		return () => clearTimeout(timer);
	}, [expiresAt]);

	// Auto-initiate pairing on first load if not logged in
	useEffect(() => {
		if (!enabled || isUserLoading || hasUser || urlRedeem || hasSession) return noopCleanup;

		const controller = new AbortController();
		initiatePairing(undefined, {
			onSuccess: (res) => {
				if (controller.signal.aborted) return;

				setSession(startSession(res));
			},
			onError: (error) => toastError(m.auth_initialization_error(), error),
		});

		return () => {
			controller.abort();
		};
	}, [enabled, isUserLoading, hasUser, urlRedeem, hasSession, initiatePairing]);

	// Background polling for authorization on this device. Recursive timeout: a slow request must finish before the next
	// one starts, otherwise a 30 s SDK timeout stacks twelve overlapping requests on every tick. A check that is running
	// is never cancelled: a check that reports the approval consumes it on the server, so its answer must be handled.
	useEffect(() => {
		if (secret === "" || hasUser || !enabled || isExpired) return noopCleanup;

		let stopped = false;
		let checking = false;
		let failures = 0;
		let cancelPending = noopCleanup;

		const scheduleCheck = (delay: number, check: () => Promise<void>) => {
			cancelPending();
			cancelPending = startTimeout(delay, () => detach(check));
		};

		const checkStatus = async (): Promise<void> => {
			checking = true;
			const outcome = await attemptCheck(secret);
			checking = false;

			if (outcome.ok && outcome.authenticated) {
				toast.success(m.auth_device_authorized());
				onSuccessRef.current();

				return;
			}

			if (outcome.ok) {
				failures = 0;
				if (!stopped) setSession((current) => (current?.pollError ? { ...current, pollError: null } : current));
			} else {
				// 404: the code expired or the server forgot it (for example after a restart). Asking again cannot change that.
				if (outcome.error instanceof ReelVaultError && outcome.error.status === 404) {
					if (!stopped) setSession((current) => (current === null ? current : { ...current, isExpired: true }));

					return;
				}

				failures += 1;
				if (!stopped) {
					const pollError = toError(outcome.error);
					setSession((current) => (current === null ? current : { ...current, pollError }));
				}
			}

			if (!stopped) scheduleCheck(nextPollDelay(failures), checkStatus);
		};

		// A new session waits one interval before its first check.
		scheduleCheck(POLL_INTERVAL_MS, checkStatus);
		checkNowRef.current = () => {
			// A check still running may hold the approval; asking again now would only find the code gone.
			if (checking) return;

			failures = 0;
			cancelPending();
			detach(checkStatus);
		};

		return () => {
			stopped = true;
			cancelPending();
			checkNowRef.current = noopCleanup;
		};
	}, [secret, hasUser, enabled, isExpired]);

	const startPairing = () => {
		if (isPending) return;

		initiatePairing(undefined, {
			onSuccess: (res) => {
				setSession(startSession(res));
			},
			onError: (error) => toastError(m.auth_initialization_error(), error),
		});
	};

	// A failed status check retries the same code. Without a live code, retry makes a new one.
	const retry = () => {
		if (session === null || session.isExpired) {
			startPairing();

			return;
		}

		setSession((current) => (current === null ? current : { ...current, pollError: null }));
		checkNowRef.current();
	};

	return {
		pairCode: session?.code ?? "",
		pairExpiresAt: expiresAt,
		isExpired,
		isPending,
		error: initiateError ?? session?.pollError ?? null,
		startPairing,
		retry,
	};
}
