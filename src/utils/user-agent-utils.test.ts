import { describe, expect, test } from "bun:test";

import { readBrowserName, readOsName } from "@/utils/user-agent-utils";

const IOS_SAFARI =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const IOS_CHROME =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1";
const IOS_FIREFOX =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15";
const IOS_EDGE =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/126.0.2592.56 Version/17.0 Mobile/15E148 Safari/604.1";
const ANDROID_EDGE =
	"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.2592.56";
const IOS_OPERA =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) OPiOS/16.0.14.123456 Mobile/15E148 Safari/9537.53";
const SAMSUNG_INTERNET =
	"Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";

describe("user-agent parsing", () => {
	test("identifies iOS browser variants instead of reporting them all as Safari", () => {
		expect(readBrowserName(IOS_SAFARI)).toBe("Safari");
		expect(readBrowserName(IOS_CHROME)).toBe("Chrome");
		expect(readBrowserName(IOS_FIREFOX)).toBe("Firefox");
		expect(readBrowserName(IOS_EDGE)).toBe("Edge");
	});

	test("identifies Edge Android, Opera iOS and Samsung Internet instead of their engine aliases", () => {
		expect(readBrowserName(ANDROID_EDGE)).toBe("Edge");
		expect(readBrowserName(IOS_OPERA)).toBe("Opera");
		expect(readBrowserName(SAMSUNG_INTERNET)).toBe("Samsung Internet");
		expect(readOsName(ANDROID_EDGE)).toBe("Android");
		expect(readOsName(SAMSUNG_INTERNET)).toBe("Android");
	});

	test("reads the iOS operating system and leaves unknown agents undefined", () => {
		expect(readOsName(IOS_CHROME)).toBe("iOS");
		expect(readBrowserName("curl/8.0")).toBeUndefined();
		expect(readOsName("curl/8.0")).toBeUndefined();
	});
});
