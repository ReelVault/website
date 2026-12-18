import { forwardedProtoFor } from "./server-security";

export type ApiFetcher = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Dependencies for the API proxy, injectable so its failure path can be tested. */
export interface ApiProxyDeps {
	fetcher?: ApiFetcher;
	logError?: (message: string, error: unknown) => void;
}

/** Forwards an API request to the backend, passing the original host and client address along. */
export async function proxyToApi(
	req: Request,
	url: URL,
	proxyTarget: string,
	clientIp: string | undefined,
	deps: ApiProxyDeps = {},
): Promise<Response> {
	const fetcher = deps.fetcher ?? fetch;
	const logError = deps.logError ?? console.error;
	const targetUrl = new URL(url.pathname + url.search, proxyTarget);
	// Ask the backend for an uncompressed body: Bun's fetch already decodes
	// the upstream encoding, so forwarding the original `content-encoding`
	// made the browser try to decode an already-decoded body
	// (ERR_CONTENT_DECODING_FAILED).
	const proxyHeaders = new Headers(req.headers);
	proxyHeaders.set("accept-encoding", "identity");

	// let the backend see the original client instead of this server.
	// `host` is dropped so fetch sets it for the target; the original goes
	// into x-forwarded-host.
	const originalHost = proxyHeaders.get("host");
	proxyHeaders.delete("host");
	if (originalHost) proxyHeaders.set("x-forwarded-host", originalHost);

	proxyHeaders.set("x-forwarded-proto", forwardedProtoFor(req, url.protocol.replace(":", "")));

	if (clientIp) {
		const previous = proxyHeaders.get("x-forwarded-for");
		proxyHeaders.set("x-forwarded-for", previous ? `${previous}, ${clientIp}` : clientIp);
	}

	try {
		return await fetcher(targetUrl.toString(), {
			method: req.method,
			headers: proxyHeaders,
			body: req.body,
			redirect: "manual",
			// Abort the upstream request when the browser disconnects; without this
			// an abandoned media/API request kept running against the backend.
			signal: req.signal,
		});
	} catch (error) {
		// A disconnected browser aborts its own request; there is no error to report.
		if (!req.signal.aborted) logError(`API proxy request to ${targetUrl.origin} failed`, error);

		return new Response("Bad Gateway", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
	}
}
