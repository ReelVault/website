import { describe, expect, it } from "bun:test";

import { checkProperty, custom } from "@/test-utils/property.helper";
import { extractFileIdFromUrl } from "@/utils/metadata-utils";

const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_~.";
const ORIGINS = ["", "/api-proxy", "https://host", "http://host:8080"] as const;
const SUFFIXES = ["", "?width=500&quality=80", "#poster", "/original.webp", "?v=2#fragment"] as const;

function pick<T>(random: () => number, values: readonly [T, ...T[]]): T {
	return values[Math.floor(random() * values.length)] ?? values[0];
}

function token(random: () => number, alphabet: string, minLength: number, maxLength: number): string {
	const length = minLength + Math.floor(random() * (maxLength - minLength + 1));
	let value = "";

	for (let index = 0; index < length; index++) {
		value += alphabet.charAt(Math.floor(random() * alphabet.length));
	}

	return value;
}

describe("extractFileIdFromUrl", () => {
	it("extracts the image id from a server image URL", () => {
		expect(extractFileIdFromUrl("/v1/images/abc-123")).toBe("abc-123");
		expect(extractFileIdFromUrl("http://host/v1/images/abc-123")).toBe("abc-123");
	});

	it("stops at the query string", () => {
		expect(extractFileIdFromUrl("/v1/images/abc-123?width=500&quality=80")).toBe("abc-123");
	});

	it("returns null for missing or non-image URLs", () => {
		expect(extractFileIdFromUrl(null)).toBeNull();
		expect(extractFileIdFromUrl(undefined)).toBeNull();
		expect(extractFileIdFromUrl("/v1/media-files/mf-1/artifacts/art-1")).toBeNull();
	});

	it("extracts exactly the id from any versioned image URL, whatever the origin or suffix", () => {
		checkProperty(
			custom((random) => {
				const origin = pick(random, ORIGINS);
				const version = String(1 + Math.floor(random() * 99));
				const id = token(random, ID_ALPHABET, 1, 24);
				const suffix = pick(random, SUFFIXES);

				return { id, url: `${origin}/v${version}/images/${id}${suffix}` };
			}),
			({ id, url }) => {
				expect(extractFileIdFromUrl(url)).toBe(id);
			},
			{ runs: 300, seed: 0x494d4147 },
		);
	});

	it("never extracts an id from the unversioned legacy image prefix", () => {
		checkProperty(
			custom((random) => {
				const origin = pick(random, ORIGINS);
				const id = token(random, ID_ALPHABET, 1, 24);
				const suffix = pick(random, SUFFIXES);

				return `${origin}/api/images/${id}${suffix}`;
			}),
			(url) => {
				expect(extractFileIdFromUrl(url)).toBeNull();
			},
			{ runs: 200, seed: 0x4c454741 },
		);
	});
});
