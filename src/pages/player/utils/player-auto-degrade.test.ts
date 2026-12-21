import { describe, expect, test } from "bun:test";

import { planAutoDegrade } from "./player-auto-degrade";

/**
 * The one-shot degrade must survive stalls it cannot act on: spending it
 * before the estimate is checked silently disabled degradation for the
 * rest of the session.
 */
describe("planAutoDegrade", () => {
	test("an unusable estimate (0 or unknown) does not consume the shot", () => {
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 0 })).toEqual({ consume: false });
	});

	test("a fast estimate does not consume the shot", () => {
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 4800 })).toEqual({ consume: false });
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 9000 })).toEqual({ consume: false });
	});

	test("a mid estimate degrades to the HD cap and consumes the shot", () => {
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 3000 })).toEqual({ consume: true, target: 2500 });
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 2500 })).toEqual({ consume: true, target: 2500 });
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 4799 })).toEqual({ consume: true, target: 2500 });
	});

	test("a low estimate degrades to the saver cap and consumes the shot", () => {
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 2499 })).toEqual({ consume: true, target: 1200 });
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 800 })).toEqual({ consume: true, target: 1200 });
		expect(planAutoDegrade({ used: false, maxBitrateSet: false, estimateKbps: 1 })).toEqual({ consume: true, target: 1200 });
	});

	test("an already-used shot or a manual bitrate cap never degrades", () => {
		expect(planAutoDegrade({ used: true, maxBitrateSet: false, estimateKbps: 3000 })).toEqual({ consume: false });
		expect(planAutoDegrade({ used: false, maxBitrateSet: true, estimateKbps: 3000 })).toEqual({ consume: false });
		expect(planAutoDegrade({ used: true, maxBitrateSet: true, estimateKbps: 800 })).toEqual({ consume: false });
	});
});
