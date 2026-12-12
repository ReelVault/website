import { afterAll, describe, expect, it } from "bun:test";
import { ReelVaultError } from "@reelvault/sdk/client";
import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { reelvault } from "@/client/client";
import { viewerKeys } from "@/client/utils/query-keys";
import { ensureSetupComplete } from "@/routes/__root";
import { bootstrapFixture } from "@/test-utils/bootstrap-fixture";
import { restoreViewerStub, stubViewer, stubViewerFailure } from "@/test-utils/viewer-stub";

afterAll(() => {
	restoreViewerStub();
});

async function guardOutcome(queryClient: QueryClient): Promise<string | null> {
	try {
		await ensureSetupComplete(queryClient);

		return null;
	} catch (error) {
		if (isRedirect(error)) return String(error.options.to);

		throw error;
	}
}

describe("root setup guard", () => {
	it("redirects to /setup when the server's next step is setup", async () => {
		stubViewer(bootstrapFixture({ setup: { required: true, tokenRequired: false, next: "setup" } }));

		expect(await guardOutcome(new QueryClient())).toBe("/setup");
	});

	it("does not block public or auth routes when setup is complete", async () => {
		stubViewer(bootstrapFixture({ setup: { required: false, tokenRequired: false, next: "login" } }));

		expect(await guardOutcome(new QueryClient())).toBeNull();
	});

	it("resolves setup from the shared setup cache", async () => {
		let calls = 0;
		reelvault.setup.get = () => {
			calls += 1;

			return Promise.resolve(bootstrapFixture().setup);
		};
		const queryClient = new QueryClient();
		queryClient.setQueryData(viewerKeys.setup(), { required: false, tokenRequired: true, next: "app" });
		queryClient.setQueryData(viewerKeys.announcement(), null);

		expect(await guardOutcome(queryClient)).toBeNull();
		expect(calls).toBe(0);
	});

	it("lets the shell render when the server is unreachable (X95)", async () => {
		stubViewerFailure(new Error("offline"));
		const queryClient = new QueryClient();
		queryClient.setQueryDefaults(viewerKeys.setup(), { retry: false });
		queryClient.setQueryDefaults(viewerKeys.announcement(), { retry: false });

		expect(await guardOutcome(queryClient)).toBeNull();
		// The failed fetch is cached on the shared setup entry, so the live
		// RequireAuth/OfflineBanner states can surface it instead of a blank screen.
		expect(queryClient.getQueryState(viewerKeys.setup())?.status).toBe("error");
	});

	it("does not redirect on a 5xx server response", async () => {
		stubViewerFailure(new ReelVaultError(503, "Service Unavailable", null, "/v1/server"));
		const queryClient = new QueryClient();
		queryClient.setQueryDefaults(viewerKeys.setup(), { retry: false });
		queryClient.setQueryDefaults(viewerKeys.announcement(), { retry: false });

		expect(await guardOutcome(queryClient)).toBeNull();
	});
});
