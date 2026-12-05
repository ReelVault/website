import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { ReactNode } from "react";
import { ensureDom, unregisterDom } from "./register-dom";

/** DPR-aware requests are capped locally, and the blur token survives a remount. */

beforeAll(() => {
	ensureDom();
	Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 2 });
});

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { overwriteGetLocale } = await import("@/paraglide/runtime");

overwriteGetLocale(() => "en");

const originalLocalStorage: unknown = Reflect.get(globalThis, "localStorage");
const values = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
	configurable: true,
	writable: true,
	value: {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => values.set(key, value),
		removeItem: (key: string) => values.delete(key),
	},
});

const { ApiImage } = await import("@/components/ui/api-image");
const { WebDisplayPreferences } = await import("@/components/profile-preferences/web-display-preferences");
const { useBackdropBlur } = await import("@/client/hooks/use-web-display-preferences");
const { setImageWidthLimit } = await import("@/utils/web-display-preferences");

function BlurredImage() {
	const blurred = useBackdropBlur();

	return <ApiImage fileId="file-1" width={600} blurred={blurred} />;
}

function Harness({ children }: { children: ReactNode }) {
	return <>{children}</>;
}

afterEach(() => {
	cleanup();
	values.clear();
});

afterAll(() => {
	if (originalLocalStorage === undefined) Reflect.deleteProperty(globalThis, "localStorage");
	else Object.defineProperty(globalThis, "localStorage", { value: originalLocalStorage, configurable: true, writable: true });
	unregisterDom();
});

describe("web image preferences", () => {
	test("DPR-scaled image width is capped by the stored quality limit", () => {
		setImageWidthLimit(1000);
		const view = render(<ApiImage fileId="file-1" width={600} />);
		const img = view.container.querySelector("img") as HTMLImageElement;
		const requested = new URL(img.src).searchParams.get("width");

		expect(requested).toBe("1000");
	});

	test("fill srcset reaches the 1920 px backdrop once per width, at display quality", () => {
		const view = render(<ApiImage fileId="file-1" fill />);
		const img = view.container.querySelector("img") as HTMLImageElement;
		const candidates = (img.getAttribute("srcset") ?? "").split(", ").map((candidate) => {
			const [url, descriptor] = candidate.split(" ");
			return { descriptor, quality: new URL(url ?? "", "http://localhost").searchParams.get("quality") };
		});

		// DPR 2: 384 -> 828, 640 -> 1500, 1080 and wider -> 1920 (the 1500 and 1920 CSS candidates are duplicates and drop out).
		expect(candidates.map((candidate) => candidate.descriptor)).toEqual(["828w", "1500w", "1920w"]);
		expect(candidates.map((candidate) => candidate.quality)).toEqual(["85", "85", "85"]);
	});

	test("fill srcset at 1x offers the full ladder up to the 1920 px backdrop", () => {
		Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 1 });
		try {
			const view = render(<ApiImage fileId="file-1" fill />);
			const img = view.container.querySelector("img") as HTMLImageElement;
			const descriptors = (img.getAttribute("srcset") ?? "").split(", ").map((candidate) => candidate.split(" ")[1]);

			expect(descriptors).toEqual(["384w", "640w", "1080w", "1500w", "1920w"]);
		} finally {
			Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 2 });
		}
	});

	test("blur toggle adds the token and persists across a remount", async () => {
		const view = render(
			<Harness>
				<WebDisplayPreferences />
				<BlurredImage />
			</Harness>,
		);
		const image = () => view.container.querySelector("img") as HTMLImageElement;

		expect(image().className).not.toContain("blur-sm");
		fireEvent.click(view.getByRole("switch"));

		await waitFor(() => expect(values.get("reelvault:web:blurBackdrops")).toBe("true"));
		expect(image().className).toContain("blur-sm");

		cleanup();
		const again = render(<BlurredImage />);
		expect((again.container.querySelector("img") as HTMLImageElement).className).toContain("blur-sm");
	});
});
