import { afterAll, describe, expect, it } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { reelvault } from "@/client/client";
import { viewerKeys } from "@/client/utils/query-keys";
import { ensureSetupComplete } from "../src/routes/__root";
import { bootstrapFixture } from "./bootstrap-fixture";

const originalGet = reelvault.bootstrap.get.bind(reelvault.bootstrap);

afterAll(() => {
	reelvault.bootstrap.get = originalGet;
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
	it("redirects to /setup when bootstrap's next step is setup", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFixture({ setup: { required: true, tokenRequired: false, next: "setup" } }));

		expect(await guardOutcome(new QueryClient())).toBe("/setup");
	});

	it("does not block public or auth routes when setup is complete", async () => {
		reelvault.bootstrap.get = () => Promise.resolve(bootstrapFixture({ setup: { required: false, tokenRequired: false, next: "login" } }));

		expect(await guardOutcome(new QueryClient())).toBeNull();
	});

	it("resolves bootstrap from the shared viewer cache", async () => {
		let calls = 0;
		reelvault.bootstrap.get = () => {
			calls += 1;

			return Promise.resolve(bootstrapFixture());
		};
		const queryClient = new QueryClient();
		queryClient.setQueryData(viewerKeys.bootstrap(), bootstrapFixture({ setup: { required: false, tokenRequired: true, next: "app" } }));

		expect(await guardOutcome(queryClient)).toBeNull();
		expect(calls).toBe(0);
	});
});
