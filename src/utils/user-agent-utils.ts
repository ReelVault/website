const BROWSER_TOKENS: ReadonlyArray<readonly [token: string, name: string]> = [
	["Edg/", "Edge"],
	["EdgA/", "Edge"],
	["EdgiOS/", "Edge"],
	["OPR/", "Opera"],
	["OPiOS/", "Opera"],
	["SamsungBrowser/", "Samsung Internet"],
	["FxiOS/", "Firefox"],
	["Firefox/", "Firefox"],
	["CriOS/", "Chrome"],
	["Chrome/", "Chrome"],
	["Safari/", "Safari"],
];

const OS_TOKENS: ReadonlyArray<readonly [token: string, name: string]> = [
	["Windows", "Windows"],
	["Android", "Android"],
	["iPhone", "iOS"],
	["iPad", "iOS"],
	["Mac OS X", "macOS"],
	["Linux", "Linux"],
];

function matchToken(userAgent: string, tokens: ReadonlyArray<readonly [string, string]>): string | undefined {
	return tokens.find(([token]) => userAgent.includes(token))?.[1];
}

/** The browser name in a user agent string (Edge before Chrome, Chrome before Safari), or undefined when it is not recognised. */
export function readBrowserName(userAgent: string): string | undefined {
	return matchToken(userAgent, BROWSER_TOKENS);
}

/** The operating system name in a user agent string, or undefined when it is not recognised. */
export function readOsName(userAgent: string): string | undefined {
	return matchToken(userAgent, OS_TOKENS);
}
