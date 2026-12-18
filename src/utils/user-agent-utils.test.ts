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

describe("user-agent parsing", () => {
	test("identifies iOS browser variants instead of reporting them all as Safari", () => {
		expect(readBrowserName(IOS_SAFARI)).toBe("Safari");
		expect(readBrowserName(IOS_CHROME)).toBe("Chrome");
		expect(readBrowserName(IOS_FIREFOX)).toBe("Firefox");
		expect(readBrowserName(IOS_EDGE)).toBe("Edge");
	});

	test("reads the iOS operating system and leaves unknown agents undefined", () => {
		expect(readOsName(IOS_CHROME)).toBe("iOS");
		expect(readBrowserName("curl/8.0")).toBeUndefined();
		expect(readOsName("curl/8.0")).toBeUndefined();
	});
});
