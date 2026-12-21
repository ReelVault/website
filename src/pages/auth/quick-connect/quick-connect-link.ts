import {
	buildQuickConnectUrl as buildSdkQuickConnectUrl,
	formatQuickConnectCode,
	isCompleteQuickConnectCode,
	parseQuickConnectPayload,
} from "@reelvault/sdk/common/quick-connect";

import { ensureUrlCanParse } from "@/utils/compat";

/** `pair`: a signed-out screen's code, approved on a signed-in device. `redeem`: a login for a second device (the voucher). */
type QuickConnectLinkKind = "pair" | "redeem";

/** The page a Quick Connect link opens, and the page a sign-in returns to. */
export const QUICK_CONNECT_PATH = "/quick-connect";

/** The parameters that carry a code: the fragment form, and the older query form. */
const CODE_PARAMS = ["code", "redeem"] as const;

const PENDING_PAIR_CODE_KEY = "reelvault.quickConnect.pairCode";
/** A pairing code waits this long for the sign-in round trip; an older one is not used. */
const PENDING_PAIR_CODE_MAX_AGE_MS = 10 * 60 * 1000;

/**
 * The URL a QR code carries, built by the SDK so every client writes the same link. The code sits in the fragment,
 * which browsers never send to a server. Empty unless the code is a complete server code, so no QR is drawn.
 */
export function buildQuickConnectUrl({ origin, kind, code }: { origin: string; kind: QuickConnectLinkKind; code: string }): string {
	ensureUrlCanParse();
	if (!isCompleteQuickConnectCode(code)) return "";

	return buildSdkQuickConnectUrl(origin, { kind, code });
}

interface QuickConnectLink {
	/** Pairing code to approve on a signed-in device. */
	pair: string | undefined;
	/** Voucher to redeem on a signed-out device. */
	voucher: string | undefined;
}

/**
 * The code an address carries, read by the SDK's parser so this page accepts the same links the SDK and the app accept:
 * the fragment when it carries the code, the older `?code=` or `?redeem=` query otherwise, and never both. Only http and
 * https, on the quick-connect path.
 * `href` is the router's address, relative to `origin`.
 */
/** Parses with the URL constructor (works on every supported browser; `URL.canParse` is not required). */
function resolveLinkUrl(href: string, origin: string): URL | null {
	try {
		return new URL(href, origin);
	} catch {
		return null;
	}
}

export function readQuickConnectLink({ href, origin }: { href: string; origin: string }): QuickConnectLink {
	ensureUrlCanParse();
	const url = resolveLinkUrl(href, origin);
	const payload = url ? parseQuickConnectPayload(url.href) : null;
	if (payload === null) return { pair: undefined, voucher: undefined };

	return payload.kind === "pair" ? { pair: payload.code, voucher: undefined } : { pair: undefined, voucher: payload.code };
}

/** True when the address carries a Quick Connect parameter in either form, so the page clears it after reading. */
export function hasQuickConnectParams({ href, origin }: { href: string; origin: string }): boolean {
	const url = resolveLinkUrl(href, origin);
	if (!url) return false;

	const fragment = new URLSearchParams(url.hash.slice(1));

	return CODE_PARAMS.some((name) => fragment.has(name) || url.searchParams.has(name));
}

/**
 * Keeps a pairing code across the sign-in redirect in session storage, so the code never sits in a URL. When storage
 * is blocked nothing is kept, and the visitor enters the code again after signing in.
 */
export function rememberPairCodeForSignIn(code: string): void {
	try {
		sessionStorage.setItem(PENDING_PAIR_CODE_KEY, JSON.stringify({ code, savedAt: Date.now() }));
	} catch {
		// Storage is unavailable, so the code is not kept.
	}
}

/** The pairing code kept for the sign-in round trip, while it is recent. Reading does not remove it. */
export function readPairCodeFromSignIn(): string | undefined {
	try {
		const stored: unknown = JSON.parse(sessionStorage.getItem(PENDING_PAIR_CODE_KEY) ?? "null");
		if (typeof stored !== "object" || stored === null || !("code" in stored) || !("savedAt" in stored)) return undefined;

		const { code, savedAt } = stored;
		const isRecent = typeof savedAt === "number" && Date.now() - savedAt <= PENDING_PAIR_CODE_MAX_AGE_MS;

		return isRecent && typeof code === "string" && isCompleteQuickConnectCode(code) ? formatQuickConnectCode(code) : undefined;
	} catch {
		return undefined;
	}
}

/** Drops the kept pairing code once the signed-in screen has taken it. */
export function forgetPairCodeFromSignIn(): void {
	try {
		sessionStorage.removeItem(PENDING_PAIR_CODE_KEY);
	} catch {
		// Storage is unavailable, so there is nothing to remove.
	}
}

/** Where a code the server refuses here goes next: a pairing code sent to redeem is approved, and a login code sent to approve is redeemed. */
type QuickConnectRefusalRoute = "approve" | "redeem";

/**
 * The other flow for a refused code, or null for any other error, which keeps its own message. The server sends dotted
 * codes; the translation keys are the same codes with underscores.
 */
export function quickConnectRefusalRoute(error: unknown): QuickConnectRefusalRoute | null {
	const code = errorCodeOf(error)?.replace(/[.-]/g, "_");
	if (code === "quick_connect_code_requires_authorize") return "approve";
	if (code === "quick_connect_code_requires_redeem") return "redeem";

	return null;
}

function errorCodeOf(error: unknown): string | undefined {
	if (error && typeof error === "object" && "code" in error && typeof error.code === "string") return error.code;

	return undefined;
}
