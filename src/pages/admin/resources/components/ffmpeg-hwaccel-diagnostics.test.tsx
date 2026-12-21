import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { AdminFfmpegCapabilities } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** A verification code the catalog does not know yet falls back to translated text, never the raw code. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

const capabilities = {
	version: "7.1",
	binaryPath: "/usr/bin/ffmpeg",
	configured: "auto",
	effective: { type: "none", device: null, h264Encoder: "libx264", hevcEncoder: "libx265" },
	verification: { encoder: "libx264", ok: false, code: "ffmpeg.brand_new_code", detail: null },
	decodeTest: null,
	hwaccelApis: [],
	hardwareEncoders: [],
	driDevice: null,
	toneMappingMethod: "none",
	toneMapping: "none",
	toneMapAlgorithm: "bt2390",
} as unknown as AdminFfmpegCapabilities;

beforeAll(async () => {
	await mock.module("@/client/hooks/use-ffmpeg-capabilities", () => ({
		useFfmpegCapabilities: () => ({
			capabilities,
			isLoading: false,
			isRefreshing: false,
			refresh: mock(() => undefined),
			error: null,
			refetch: mock(() => Promise.resolve()),
		}),
	}));
});

const { FfmpegHwaccelDiagnostics } = await import("@/pages/admin/resources/components/ffmpeg-hwaccel-diagnostics");

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("ffmpeg hwaccel diagnostics", () => {
	test("an unknown verification code shows the translated fallback instead of the raw code", () => {
		const view = render(<FfmpegHwaccelDiagnostics />);

		expect(view.getByText("Unknown error")).toBeTruthy();
		expect(view.queryByText("ffmpeg.brand_new_code")).toBeNull();
	});
});
