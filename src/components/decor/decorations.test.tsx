import { afterEach, describe, expect, mock, test } from "bun:test";

import type { PluginUiManifestResponse } from "@reelvault/sdk/plugin";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

const manifest: PluginUiManifestResponse = {
	plugins: {
		"org.example.seasons": {
			name: "Seasons",
			version: "1.0.0",
			seasonalEvents: [
				{
					id: "christmas",
					name: "Christmas",
					from: "12-01",
					to: "12-26",
					decorations: [
						{ kind: "image", anchor: "logo", asset: "./assets/hat.svg", placement: "top-start", width: 40, height: 30 },
						{ kind: "image", anchor: "logo", asset: "../assets/evil.svg", placement: "top-start", width: 40, height: 30 },
						{ kind: "particles", anchor: "page", asset: "./assets/flake.svg", count: 3, size: 8 },
					],
				},
			],
		},
	},
};

let pathname = "/dashboard";

const PACKAGE_PREFIX = /^\.\//;

await mock.module("@tanstack/react-router", () => ({
	useLocation: ({ select }: { select: (location: { pathname: string }) => unknown }) => select({ pathname }),
}));
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	usePluginUiManifest: () => ({ data: manifest }),
	// Mirrors the real helper's contract: a refused path comes back undefined.
	getPluginUiFileUrl: (pluginId: string, path: string) =>
		path.includes("..") ? undefined : `/v1/plugins/ui/${pluginId}/${path.replace(PACKAGE_PREFIX, "")}`,
}));

const { DecorAnchor } = await import("./decor-anchor");
const { DecorationsProvider } = await import("./decorations");

const renderLogo = () =>
	render(
		<DecorationsProvider>
			<DecorAnchor name="logo" />
		</DecorationsProvider>,
	);

afterEach(() => {
	cleanup();
	pathname = "/dashboard";
});
registerDomSuite(() => mock.restore());

describe("seasonal decorations", () => {
	test("draws an event image on its anchor, with the plugin's asset URL", () => {
		const view = renderLogo();

		const hat = view.baseElement.querySelector<HTMLElement>('[data-decor="logo"]');

		expect(hat?.style.backgroundImage).toBe('url("/v1/plugins/ui/org.example.seasons/assets/hat.svg?v=1.0.0")');
	});

	test("skips a decoration whose asset path is refused, keeping the valid ones", () => {
		const view = renderLogo();

		const hats = view.baseElement.querySelectorAll<HTMLElement>('[data-decor="logo"]');

		expect(hats).toHaveLength(1);
		expect(hats[0]?.style.backgroundImage).toBe('url("/v1/plugins/ui/org.example.seasons/assets/hat.svg?v=1.0.0")');
	});

	test("lets the page's particles fall", () => {
		expect(renderLogo().baseElement.querySelectorAll(".seasonal-particle")).toHaveLength(3);
	});

	test("draws nothing in the player", () => {
		pathname = "/player/abc";

		expect(renderLogo().baseElement.querySelectorAll("[data-decor], .seasonal-particle")).toHaveLength(0);
	});
});
