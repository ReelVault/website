// Boot mirror of the server-owned theme preference: paint the last applied
// theme before any JS loads so a light profile does not flash dark. Kept as a
// self-hosted file (not inline) so the strict script-src 'self' CSP allows it.
// The server preference still wins once the app boots.
try {
	const mirroredTheme = localStorage.getItem("theme");
	if (mirroredTheme === "light" || mirroredTheme === "dark") {
		document.documentElement.classList.remove("light", "dark");
		document.documentElement.classList.add(mirroredTheme);
		document.documentElement.style.colorScheme = mirroredTheme;
	}
} catch {
	// Storage can be blocked (private mode); the default theme then stays.
}
