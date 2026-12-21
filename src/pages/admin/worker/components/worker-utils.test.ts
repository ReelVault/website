import { describe, expect, test } from "bun:test";

import { getScheduledTaskMeta, getWorkerMeta } from "./worker-utils";

/**
 * Plugin jobs/tasks are namespaced by the server as `${pluginId}:${jobName}`
 * (job name plugin-supplied or a generated `job-N`); the old bare ids
 * (`intro-skipper-analyze-all`, `media-requests-sync`) never occur anymore.
 */
describe("worker labels for plugin jobs", () => {
	test("a namespaced official plugin job formats as `<plugin>: <job>`", () => {
		expect(getWorkerMeta("org.reelvault.intro-skipper:analyze-all").title).toBe("intro-skipper: analyze-all");
	});

	test("a namespaced third-party plugin job formats the same way instead of showing the raw id", () => {
		expect(getWorkerMeta("com.example.requests:sync").title).toBe("com.example.requests: sync");
	});

	test("a generated plugin job name stays visible next to its plugin", () => {
		expect(getWorkerMeta("org.reelvault.intro-skipper:job-1").title).toBe("intro-skipper: job-1");
	});

	test("core workers keep their curated labels", () => {
		expect(getWorkerMeta("library-scan").title).toBe("Library scan");
		expect(getScheduledTaskMeta("library-scan").title).not.toBe("library-scan");
	});

	test("a namespaced plugin task keeps the raw id as title sentinel so callers show the server-provided name", () => {
		const meta = getScheduledTaskMeta("org.reelvault.intro-skipper:analyze-all");

		expect(meta.title).toBe("org.reelvault.intro-skipper:analyze-all");
		expect(meta.description).toBe("");
	});

	test("the retired bare plugin ids get no curated label", () => {
		expect(getScheduledTaskMeta("intro-skipper-analyze-all").title).toBe("intro-skipper-analyze-all");
		expect(getScheduledTaskMeta("media-requests-sync").title).toBe("media-requests-sync");
	});
});
