import { describe, expect, test } from "bun:test";

import { noIndexArtifactProblems } from "./noindex-dist-guard";

const META = '<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />';
const DISALLOW_ALL = "User-agent: *\nDisallow: /\n";
const problems = (robots: string, html = `<head>${META}</head>`) => noIndexArtifactProblems({ html, robots });

describe("no-index build guard", () => {
	test("accepts the shipped artifacts", () => {
		expect(problems(DISALLOW_ALL)).toEqual([]);
	});

	test("rejects a missing meta tag", () => {
		expect(problems(DISALLOW_ALL, "<head></head>")).toHaveLength(1);
	});

	test("rejects a commented-out meta tag", () => {
		expect(problems(DISALLOW_ALL, `<head><!-- ${META} --></head>`)).toHaveLength(1);
	});

	test("accepts a meta tag that follows an unrelated comment", () => {
		expect(problems(DISALLOW_ALL, `<head><!-- analytics -->${META}</head>`)).toEqual([]);
	});

	test("rejects Allow: / under the wildcard group", () => {
		expect(problems("User-agent: *\nAllow: /\n")).toHaveLength(1);
	});

	test("rejects a wildcard group that allows while a specific agent disallows", () => {
		expect(problems("User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nDisallow: /\n")).toHaveLength(1);
	});

	test("rejects a specific user-agent group that allows the root", () => {
		expect(problems(`${DISALLOW_ALL}\nUser-agent: GPTBot\nAllow: /\n`)).toHaveLength(1);
	});

	test("rejects an empty Disallow under the wildcard group", () => {
		expect(problems("User-agent: *\nDisallow:\n")).toHaveLength(1);
	});

	test("rejects a robots.txt without a wildcard group", () => {
		expect(problems("User-agent: Googlebot\nDisallow: /\n")).toHaveLength(1);
	});

	test("rejects a partial Disallow that leaves the root crawlable", () => {
		expect(problems("User-agent: *\nDisallow: /private\n")).toHaveLength(1);
	});

	test("accepts comments, lowercase fields and a wildcard pattern", () => {
		expect(problems("# no crawling\nuser-agent: * # everyone\ndisallow: /* # nothing\n")).toEqual([]);
	});

	test("accepts a more specific Allow under a disallowed root", () => {
		expect(problems("User-agent: *\nDisallow: /\nAllow: /public\n")).toEqual([]);
	});
});
