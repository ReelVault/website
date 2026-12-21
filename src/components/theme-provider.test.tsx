import { afterEach, describe, expect, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import { ThemeProvider, useTheme } from "./theme-provider";

/**
 * The server profile preference owns the theme; localStorage is only a boot
 * mirror. The provider seeds from the mirror (no flash on a returning visit),
 * mirrors whatever the owner pushes through `setTheme`, and ignores raw
 * storage writes — they are never an owner.
 */

ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");

function ThemeProbe() {
	const { theme, resolvedTheme, setTheme } = useTheme();

	return (
		<div>
			<span data-testid="theme">{theme}</span>
			<span data-testid="resolved">{resolvedTheme}</span>
			<button type="button" onClick={() => setTheme("light")}>
				apply light
			</button>
		</div>
	);
}

afterEach(() => {
	cleanup();
	localStorage.removeItem("theme");
	document.documentElement.className = "";
});
registerDomSuite(() => undefined);

describe("ThemeProvider boot mirror", () => {
	test("seeds from the local mirror and mirrors the applied theme back", () => {
		localStorage.setItem("theme", "light");

		const view = render(
			<ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
				<ThemeProbe />
			</ThemeProvider>,
		);

		expect(view.getByTestId("theme").textContent).toBe("light");
		expect(document.documentElement.classList.contains("light")).toBe(true);

		fireEvent.click(view.getByRole("button", { name: "apply light" }));

		expect(localStorage.getItem("theme")).toBe("light");
	});

	test("a raw storage write does not change the applied theme", () => {
		localStorage.setItem("theme", "dark");
		const view = render(
			<ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
				<ThemeProbe />
			</ThemeProvider>,
		);
		expect(view.getByTestId("theme").textContent).toBe("dark");

		localStorage.setItem("theme", "light");
		window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: "light" }));

		expect(view.getByTestId("theme").textContent).toBe("dark");
		expect(document.documentElement.classList.contains("dark")).toBe(true);
	});
});
