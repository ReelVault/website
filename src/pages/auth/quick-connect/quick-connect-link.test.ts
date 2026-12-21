import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from "bun:test";

import {
	buildQuickConnectUrl,
	forgetPairCodeFromSignIn,
	hasQuickConnectParams,
	QUICK_CONNECT_PATH,
	quickConnectRefusalRoute,
	readPairCodeFromSignIn,
	readQuickConnectLink,
	rememberPairCodeForSignIn,
} from "@/pages/auth/quick-connect/quick-connect-link";
import { QUICK_CONNECT_INPUT_MAX_LENGTH } from "@/utils/form-utils";

import fixtures from "./quick-connect-links.json";

const ORIGIN = "https://media.example.com";
// The server issues codes without I, O, 0 and 1; the SDK builder rejects anything else.
const SERVER_CODE = "AB2C-9FGH";
const NEVER_ISSUED_CODES = ["AB1C-2D9Z", "AB0C-2D9Z", "ABIC-2D9Z", "ABOC-2D9Z"];

/** Session storage for the functions that keep a pairing code. The unit tests run without a DOM, so this stands in for it. */
function installSessionStorage(): void {
	const items = new Map<string, string>();
	Object.defineProperty(globalThis, "sessionStorage", {
		configurable: true,
		value: {
			getItem: (key: string) => items.get(key) ?? null,
			setItem: (key: string, value: string) => {
				items.set(key, value);
			},
			removeItem: (key: string) => {
				items.delete(key);
			},
		},
	});
}

afterEach(() => {
	mock.restore();
	Reflect.deleteProperty(globalThis, "sessionStorage");
});

describe("Quick Connect link payload", () => {
	it("builds a pairing link with the code in the fragment", () => {
		expect(buildQuickConnectUrl({ origin: ORIGIN, kind: "pair", code: SERVER_CODE })).toBe(
			"https://media.example.com/quick-connect#code=AB2C-9FGH",
		);
	});

	it("builds a redeem link with the code in the redeem fragment", () => {
		expect(buildQuickConnectUrl({ origin: ORIGIN, kind: "redeem", code: SERVER_CODE })).toBe(
			"https://media.example.com/quick-connect#redeem=AB2C-9FGH",
		);
	});

	it("builds no link for an incomplete code, so the screen draws no QR", () => {
		expect(buildQuickConnectUrl({ origin: ORIGIN, kind: "pair", code: "" })).toBe("");
		expect(buildQuickConnectUrl({ origin: ORIGIN, kind: "pair", code: "AB2C-9FG" })).toBe("");
	});

	it.each(NEVER_ISSUED_CODES)("builds no link for %s, which holds a character the server never issues", (code) => {
		expect(buildQuickConnectUrl({ origin: ORIGIN, kind: "pair", code })).toBe("");
	});

	it("reads a pairing code back from the link it built", () => {
		const url = buildQuickConnectUrl({ origin: ORIGIN, kind: "pair", code: SERVER_CODE });

		expect(readQuickConnectLink({ href: url, origin: ORIGIN })).toEqual({ pair: "AB2C-9FGH", voucher: undefined });
	});

	it("reads a voucher back from the link it built", () => {
		const url = buildQuickConnectUrl({ origin: ORIGIN, kind: "redeem", code: SERVER_CODE });

		expect(readQuickConnectLink({ href: url, origin: ORIGIN })).toEqual({ pair: undefined, voucher: "AB2C-9FGH" });
	});
});

describe("Quick Connect code in the page address", () => {
	it("reads a pairing code from the fragment of the router's address", () => {
		expect(readQuickConnectLink({ href: "/quick-connect#code=AB2C-9FGH", origin: ORIGIN })).toEqual({
			pair: "AB2C-9FGH",
			voucher: undefined,
		});
	});

	it("reads a voucher from the redeem fragment, formatting a raw code", () => {
		expect(readQuickConnectLink({ href: "/quick-connect#redeem=ab2c9fgh", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: "AB2C-9FGH",
		});
	});

	it("still reads the older query parameters", () => {
		expect(readQuickConnectLink({ href: "/quick-connect?code=AB2C-9FGH", origin: ORIGIN })).toEqual({
			pair: "AB2C-9FGH",
			voucher: undefined,
		});
		expect(readQuickConnectLink({ href: "/quick-connect?redeem=AB2C-9FGH", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: "AB2C-9FGH",
		});
	});

	it("refuses an address that carries a code in both the fragment and the older query", () => {
		expect(readQuickConnectLink({ href: "/quick-connect?redeem=AB2C-9FGH#code=KMNP-QRST", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: undefined,
		});
	});

	it("refuses an address with two code parameters", () => {
		expect(readQuickConnectLink({ href: "/quick-connect#code=AB2C-9FGH&redeem=AB2C-9FGH", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: undefined,
		});
	});

	it("ignores an incomplete code", () => {
		expect(readQuickConnectLink({ href: "/quick-connect#code=AB2C-9FG", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: undefined,
		});
	});

	it.each(NEVER_ISSUED_CODES)("ignores %s, which holds a character the server never issues", (code) => {
		expect(readQuickConnectLink({ href: `/quick-connect#code=${code}`, origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: undefined,
		});
	});

	it("ignores fragments that carry no Quick Connect parameter", () => {
		expect(readQuickConnectLink({ href: "/quick-connect#section=1", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: undefined,
		});
	});

	it("ignores a code on another path", () => {
		expect(readQuickConnectLink({ href: "/other#code=AB2C-9FGH", origin: ORIGIN })).toEqual({
			pair: undefined,
			voucher: undefined,
		});
	});

	it("accepts the quick-connect path with a trailing slash", () => {
		expect(readQuickConnectLink({ href: "/quick-connect/#code=AB2C-9FGH", origin: ORIGIN })).toEqual({
			pair: "AB2C-9FGH",
			voucher: undefined,
		});
	});
});

describe("Quick Connect links shared with the SDK and the app", () => {
	for (const fixture of fixtures.cases) {
		it(`reads ${fixture.name} the way the SDK parser does`, () => {
			const link = readQuickConnectLink({ href: fixture.url, origin: fixtures.origin });

			if (fixture.result === null) {
				expect(link).toEqual({ pair: undefined, voucher: undefined });
			} else if (fixture.result.kind === "pair") {
				expect(link).toEqual({ pair: fixture.result.code, voucher: undefined });
			} else {
				expect(link).toEqual({ pair: undefined, voucher: fixture.result.code });
			}
		});
	}
});

describe("Quick Connect link URL parsing without URL.canParse", () => {
	it("still reads and validates links when URL.canParse is unavailable", () => {
		const original = Object.getOwnPropertyDescriptor(URL, "canParse");
		Object.defineProperty(URL, "canParse", { configurable: true, writable: true, value: undefined });
		try {
			expect(buildQuickConnectUrl({ origin: ORIGIN, kind: "pair", code: SERVER_CODE })).toBe(
				"https://media.example.com/quick-connect#code=AB2C-9FGH",
			);
			expect(readQuickConnectLink({ href: "/quick-connect#code=AB2C-9FGH", origin: ORIGIN })).toEqual({
				pair: "AB2C-9FGH",
				voucher: undefined,
			});
			expect(readQuickConnectLink({ href: "http://[::1", origin: ORIGIN })).toEqual({ pair: undefined, voucher: undefined });
			expect(hasQuickConnectParams({ href: "/quick-connect?code=AB2C-9FGH", origin: ORIGIN })).toBe(true);
			expect(hasQuickConnectParams({ href: "http://[::1", origin: ORIGIN })).toBe(false);
		} finally {
			if (original) Object.defineProperty(URL, "canParse", original);
		}
	});
});

describe("Quick Connect parameters in the page address", () => {
	it("reports a Quick Connect parameter in either form, so the page can clear it", () => {
		expect(hasQuickConnectParams({ href: "/quick-connect#redeem=AB2C-9FGH", origin: ORIGIN })).toBe(true);
		expect(hasQuickConnectParams({ href: "/quick-connect?code=AB2C-9FGH", origin: ORIGIN })).toBe(true);
		expect(hasQuickConnectParams({ href: "/quick-connect?code=AB1C-2D9Z", origin: ORIGIN })).toBe(true);
		expect(hasQuickConnectParams({ href: "/quick-connect#section=1", origin: ORIGIN })).toBe(false);
		expect(hasQuickConnectParams({ href: "/quick-connect", origin: ORIGIN })).toBe(false);
	});
});

describe("Quick Connect pairing code across sign-in", () => {
	beforeEach(installSessionStorage);

	it("names the quick-connect page as the return path", () => {
		expect(QUICK_CONNECT_PATH).toBe("/quick-connect");
	});

	it("keeps a pairing code across the sign-in redirect, shown formatted", () => {
		rememberPairCodeForSignIn("ab2c9fgh");

		expect(readPairCodeFromSignIn()).toBe("AB2C-9FGH");

		forgetPairCodeFromSignIn();

		expect(readPairCodeFromSignIn()).toBeUndefined();
	});

	it("does not keep a code that is not complete", () => {
		rememberPairCodeForSignIn("AB2C-9FG");

		expect(readPairCodeFromSignIn()).toBeUndefined();
	});

	it("ignores a kept code after ten minutes", () => {
		const now = spyOn(Date, "now").mockReturnValue(1_000_000);
		rememberPairCodeForSignIn("AB2C9FGH");

		now.mockReturnValue(1_000_000 + 9 * 60 * 1000);
		expect(readPairCodeFromSignIn()).toBe("AB2C-9FGH");

		now.mockReturnValue(1_000_000 + 11 * 60 * 1000);
		expect(readPairCodeFromSignIn()).toBeUndefined();
	});

	it("keeps nothing, and does not throw, when storage is blocked", () => {
		Object.defineProperty(globalThis, "sessionStorage", {
			configurable: true,
			get() {
				throw new Error("storage blocked");
			},
		});

		expect(() => rememberPairCodeForSignIn("AB2C9FGH")).not.toThrow();
		expect(readPairCodeFromSignIn()).toBeUndefined();
		expect(() => forgetPairCodeFromSignIn()).not.toThrow();
	});
});

describe("Quick Connect refusal routes", () => {
	it("sends a pairing code that the redeem flow refuses to the approve flow", () => {
		expect(quickConnectRefusalRoute({ code: "quick_connect.code_requires_authorize" })).toBe("approve");
	});

	it("sends a login code that the approve flow refuses to the redeem flow", () => {
		expect(quickConnectRefusalRoute({ code: "quick_connect.code_requires_redeem" })).toBe("redeem");
	});

	it("keeps every other refusal on its own message", () => {
		expect(quickConnectRefusalRoute({ code: "cast.disabled" })).toBeNull();
		expect(quickConnectRefusalRoute({ code: undefined })).toBeNull();
		expect(quickConnectRefusalRoute(new Error("network down"))).toBeNull();
		expect(quickConnectRefusalRoute(undefined)).toBeNull();
	});
});

describe("quick-connect-code", () => {
	it("allows the eight characters plus one dash", () => {
		expect(QUICK_CONNECT_INPUT_MAX_LENGTH).toBe(9);
	});
});
