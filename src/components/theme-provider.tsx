import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useReducer, useState } from "react";

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

const THEME_CLASSES = ["light", "dark"] as const;
const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";
const DEFAULT_STORAGE_KEY = "theme";

interface ThemeProviderProps {
	children: ReactNode;
	/** Only the class strategy is used by this app (<html class="dark">). */
	attribute?: "class";
	defaultTheme?: Theme;
	enableSystem?: boolean;
	disableTransitionOnChange?: boolean;
	storageKey?: string;
}

interface ThemeContextValue {
	theme: Theme | undefined;
	resolvedTheme: ResolvedTheme | undefined;
	setTheme: (theme: Theme) => void;
}

// One context per field so each provider value is a primitive or a stable setter, never an object recreated per render.
const ThemeContext = createContext<Theme | undefined>(undefined);
const ResolvedThemeContext = createContext<ResolvedTheme | undefined>(undefined);
const SetThemeContext = createContext<(theme: Theme) => void>(() => {
	// Outside the provider there is no document theme to change.
});

function isTheme(value: string | null): value is Theme {
	return value === "light" || value === "dark" || value === "system";
}

function getSystemTheme(): ResolvedTheme {
	if (typeof window === "undefined") return "light";
	return window.matchMedia(SYSTEM_THEME_QUERY).matches ? "dark" : "light";
}

function readStoredTheme(storageKey: string): Theme | undefined {
	if (typeof window === "undefined") return undefined;

	try {
		const stored = localStorage.getItem(storageKey);
		return isTheme(stored) ? stored : undefined;
	} catch {
		return undefined;
	}
}

/**
 * The only action is a new preference; the stored value is the whole state.
 * The server profile preference owns the theme (see `ServerThemePreference` in
 * the root layout, the one caller that pushes it here); localStorage is only
 * a boot mirror of the last applied value so the first paint already matches.
 */
function themeReducer(_current: Theme | undefined, next: Theme): Theme {
	return next;
}

function resolveTheme(theme: Theme, systemTheme: ResolvedTheme, enableSystem: boolean, defaultTheme: Theme): ResolvedTheme {
	if (theme !== "system") return theme;
	if (enableSystem) return systemTheme;
	return defaultTheme === "system" ? systemTheme : defaultTheme;
}

/** Freezes transitions for one style recalculation, so a theme switch does not animate every colour. */
function disableTransitions(): () => void {
	const style = document.createElement("style");
	style.textContent = "*,*::before,*::after{transition:none!important}";
	document.head.appendChild(style);

	return () => {
		// Force the browser to resolve styles while the override is still in place.
		window.getComputedStyle(document.body);
		document.head.removeChild(style);
	};
}

function applyTheme(resolvedTheme: ResolvedTheme, disableTransitionOnChange: boolean) {
	const root = document.documentElement;
	const restoreTransitions = disableTransitionOnChange ? disableTransitions() : null;

	root.classList.remove(...THEME_CLASSES);
	root.classList.add(resolvedTheme);
	root.style.colorScheme = resolvedTheme;

	restoreTransitions?.();
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function ThemeProvider({
	children,
	defaultTheme = "dark",
	enableSystem = true,
	disableTransitionOnChange = false,
	storageKey = DEFAULT_STORAGE_KEY,
}: ThemeProviderProps) {
	const [storedTheme, setTheme] = useReducer(themeReducer, storageKey, readStoredTheme);
	const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);
	const theme = storedTheme ?? defaultTheme;
	const resolvedTheme = resolveTheme(theme, systemTheme, enableSystem, defaultTheme);

	useIsomorphicLayoutEffect(() => {
		const mediaQuery = window.matchMedia(SYSTEM_THEME_QUERY);
		const handleChange = () => {
			setSystemTheme(mediaQuery.matches ? "dark" : "light");
		};

		mediaQuery.addEventListener("change", handleChange);
		return () => mediaQuery.removeEventListener("change", handleChange);
	}, []);

	// Mirror only: persist the applied theme for the next boot's first paint.
	// Nothing reads this value back as an owner — no storage-event listener, so
	// a stray localStorage write (or another tab's mirror) cannot override the
	// server profile preference.
	useIsomorphicLayoutEffect(() => {
		if (storedTheme !== undefined) {
			try {
				localStorage.setItem(storageKey, storedTheme);
			} catch {
				// Storage can be unavailable (private mode, quota); the theme still applies for this session.
			}
		}
	}, [storedTheme, storageKey]);

	useIsomorphicLayoutEffect(() => {
		applyTheme(resolvedTheme, disableTransitionOnChange);
	}, [resolvedTheme, disableTransitionOnChange]);

	return (
		<SetThemeContext.Provider value={setTheme}>
			<ThemeContext.Provider value={theme}>
				<ResolvedThemeContext.Provider value={resolvedTheme}>{children}</ResolvedThemeContext.Provider>
			</ThemeContext.Provider>
		</SetThemeContext.Provider>
	);
}

/** Raw preference, the theme actually shown and the setter; safe to call outside the provider. */
export function useTheme(): ThemeContextValue {
	const theme = useContext(ThemeContext);
	const resolvedTheme = useContext(ResolvedThemeContext);
	const setTheme = useContext(SetThemeContext);

	return { theme, resolvedTheme, setTheme };
}
