import { NOINDEX_DIRECTIVES } from "../server-security.ts";

/**
 * Build-time guard for the no-index artifacts in `dist/`: an active robots
 * meta tag in index.html and a robots.txt that disallows every crawler group,
 * the wildcard one included. Lives outside vite.config.ts so the parsing rules
 * are unit-tested.
 */

export interface NoIndexArtifacts {
	html: string;
	robots: string;
}

interface RobotsRule {
	allow: boolean;
	pattern: string;
}

interface RobotsGroup {
	userAgents: string[];
	rules: RobotsRule[];
}

const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const ROBOTS_COMMENT = /#.*/;
const LINE_BREAK = /\r?\n/;
const REGEX_SPECIAL = /[.+?^${}()|[\]\\]/g;

/** Matches one robots.txt path pattern (`*` wildcard, optional trailing `$`) against a pathname. */
function ruleMatches(pattern: string, pathname: string): boolean {
	const anchored = pattern.endsWith("$");
	const source = (anchored ? pattern.slice(0, -1) : pattern)
		.split("*")
		.map((part) => part.replace(REGEX_SPECIAL, "\\$&"))
		.join(".*");

	return new RegExp(`^${source}${anchored ? "$" : ""}`).test(pathname);
}

/** robots.txt groups: consecutive User-agent lines share the rules that follow them. */
function parseRobots(robots: string): RobotsGroup[] {
	const groups: RobotsGroup[] = [];
	let current: RobotsGroup | undefined;

	for (const rawLine of robots.split(LINE_BREAK)) {
		const line = rawLine.replace(ROBOTS_COMMENT, "").trim();
		if (line === "") continue;

		const colon = line.indexOf(":");
		if (colon < 0) continue;
		const field = line.slice(0, colon).trim().toLowerCase();
		const value = line.slice(colon + 1).trim();

		if (field === "user-agent") {
			// A User-agent after rules starts the next group; consecutive ones share it.
			if (!current || current.rules.length > 0) {
				current = { userAgents: [], rules: [] };
				groups.push(current);
			}
			current.userAgents.push(value.toLowerCase());
		} else if ((field === "allow" || field === "disallow") && current) {
			current.rules.push({ allow: field === "allow", pattern: value });
		}
	}

	return groups;
}

/**
 * Whether a group's rules leave `pathname` disallowed. The longest matching
 * pattern wins; on a tie Allow wins (the search engines' rule), so an
 * `Allow: /` next to `Disallow: /` still opens the root.
 */
function isDisallowed(rules: RobotsRule[], pathname: string): boolean {
	let best: { allow: boolean; length: number } | undefined;

	for (const rule of rules) {
		// An empty value is "no restriction" for Disallow and "everything" for Allow.
		const matches = rule.pattern === "" ? rule.allow : ruleMatches(rule.pattern, pathname);
		if (!matches) continue;
		const length = rule.pattern.length;
		if (!best || length > best.length || (length === best.length && rule.allow)) best = { allow: rule.allow, length };
	}

	return best !== undefined && !best.allow;
}

/**
 * Problems that make the shipped no-index artifacts unsafe. Empty means the
 * build may ship: the robots meta is present and not commented out, and every
 * robots.txt group is blocked from the root.
 */
export function noIndexArtifactProblems({ html, robots }: NoIndexArtifacts): string[] {
	const problems: string[] = [];

	const visibleHtml = html.replace(HTML_COMMENT, "");
	if (!visibleHtml.includes(`<meta name="robots" content="${NOINDEX_DIRECTIVES}"`)) {
		problems.push(`index.html has no active robots meta tag (expected content="${NOINDEX_DIRECTIVES}")`);
	}

	const groups = parseRobots(robots);
	if (groups.length === 0) {
		problems.push("robots.txt has no user-agent group");
	} else {
		if (!groups.some((group) => group.userAgents.includes("*"))) {
			problems.push('robots.txt has no "User-agent: *" group, so unnamed crawlers are not addressed');
		}
		for (const group of groups) {
			if (!isDisallowed(group.rules, "/")) {
				problems.push(`robots.txt lets ${group.userAgents.join(", ")} crawl "/"`);
			}
		}
	}

	return problems;
}
