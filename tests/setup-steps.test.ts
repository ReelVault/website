import { describe, expect, test } from "bun:test";
import { setupStepOrder } from "@/pages/setup/setup-steps";

describe("setup wizard step order", () => {
	test("the profile step follows admin creation", () => {
		expect(setupStepOrder(false)).toEqual(["account", "confirm", "profile", "plugins", "libraries"]);
		expect(setupStepOrder(true)).toEqual(["token", "account", "confirm", "profile", "plugins", "libraries"]);
	});

	test("profile creation is offered only after the admin session exists", () => {
		for (const steps of [setupStepOrder(false), setupStepOrder(true)]) {
			expect(steps.indexOf("profile")).toBe(steps.indexOf("confirm") + 1);
		}
	});
});
