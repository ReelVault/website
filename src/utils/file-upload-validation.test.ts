import { describe, expect, test } from "bun:test";

import { validateUploadFile } from "./file-upload-validation";

const RULE = { extensions: [".zip", ".tgz"], maxBytes: 100 } as const;

describe("upload file validation", () => {
	test("accepts an allowed extension within the size cap", () => {
		expect(validateUploadFile({ name: "plugin.ZIP", size: 100, type: "application/octet-stream" }, RULE)).toBeNull();
	});

	test("rejects an unsupported extension and an oversized file", () => {
		expect(validateUploadFile({ name: "plugin.exe", size: 10, type: "application/octet-stream" }, RULE)).toBe("type");
		expect(validateUploadFile({ name: "plugin.zip", size: 101, type: "application/octet-stream" }, RULE)).toBe("size");
	});

	test("checks the MIME allowlist when one is configured", () => {
		const rule = { mimeTypes: ["image/png"], maxBytes: 100 } as const;
		expect(validateUploadFile({ name: "a.png", size: 10, type: "image/png" }, rule)).toBeNull();
		expect(validateUploadFile({ name: "a.png", size: 10, type: "image/svg+xml" }, rule)).toBe("type");
	});
});
