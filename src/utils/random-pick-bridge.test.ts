import { describe, expect, test } from "bun:test";

import { ReelVaultError } from "@reelvault/sdk/client";

import { closeRandomPick, getRandomPickRequest, openRandomPick, subscribeRandomPickRequest } from "@/utils/random-pick-bridge";
import { isNoCandidatesError } from "@/utils/random-pick-error";

describe("random pick bridge", () => {
	test("opening with the default asks for unwatched picks", () => {
		closeRandomPick();
		expect(getRandomPickRequest()).toBeNull();

		openRandomPick();
		expect(getRandomPickRequest()).toEqual({ unwatched: true });
		closeRandomPick();
	});

	test("reopening with the same filters is a fresh request", () => {
		openRandomPick({ unwatched: true });
		const first = getRandomPickRequest();
		closeRandomPick();
		openRandomPick({ unwatched: true });
		expect(getRandomPickRequest()).toEqual(first);
		expect(getRandomPickRequest()).not.toBe(first);
		closeRandomPick();
	});

	test("subscribers are notified on open and close", () => {
		let notifications = 0;
		const unsubscribe = subscribeRandomPickRequest(() => {
			notifications++;
		});

		openRandomPick({ unwatched: true, type: "episode" });
		closeRandomPick();
		expect(notifications).toBe(2);

		unsubscribe();
		openRandomPick();
		expect(notifications).toBe(2);
		closeRandomPick();
	});
});

describe("no-candidates response", () => {
	test("only the server's explicit code is the empty state", () => {
		const noCandidates = new ReelVaultError(
			404,
			"Not Found",
			{ code: "discover.random.no_candidates" },
			"http://localhost/v1/discover/random",
		);
		const serverError = new ReelVaultError(500, "Server Error", { code: "internal.error" }, "http://localhost/v1/discover/random");

		expect(isNoCandidatesError(noCandidates)).toBe(true);
		expect(isNoCandidatesError(serverError)).toBe(false);
		expect(isNoCandidatesError(new Error("network"))).toBe(false);
	});
});
