import { describe, expect, test } from "bun:test";
import {
	buildCreatePolicy,
	buildUpdatePolicy,
	INHERITED_POLICY,
	isInvalidPolicy,
	isPolicyRestricted,
	type ProfilePolicyValues,
	policyFromProfile,
} from "@/pages/auth/profiles/components/profile-policy.utils";

const explicit: ProfilePolicyValues = {
	ratingCeiling: "PG-13",
	blockPlayback: true,
	blockProfileCreation: false,
};

describe("profile policy create payloads", () => {
	test("inheriting sends no policy fields", () => {
		expect(buildCreatePolicy(INHERITED_POLICY)).toEqual({});
	});

	test("explicit ceiling and block are sent, untouched defaults are omitted", () => {
		expect(buildCreatePolicy(explicit)).toEqual({ ratingCeiling: "PG-13", blockPlayback: true });
	});

	test("explicit unrestricted is sent as a value, not inferred from an absent field", () => {
		expect(buildCreatePolicy({ ...INHERITED_POLICY, ratingCeiling: "unrestricted" })).toEqual({ ratingCeiling: "unrestricted" });
	});
});

describe("profile policy update payloads", () => {
	test("an unchanged form sends no policy fields", () => {
		expect(buildUpdatePolicy(explicit, explicit)).toEqual({});
	});

	test("a new ceiling and a new block are sent together", () => {
		expect(buildUpdatePolicy(INHERITED_POLICY, explicit)).toEqual({
			ratingCeiling: "PG-13",
			blockPlayback: true,
		});
	});

	test("returning to inherit clears the stored ceiling with null and clears both blocks", () => {
		const stored: ProfilePolicyValues = { ratingCeiling: "R", blockPlayback: true, blockProfileCreation: true };

		expect(buildUpdatePolicy(stored, INHERITED_POLICY)).toEqual({
			ratingCeiling: null,
			blockPlayback: false,
			blockProfileCreation: false,
		});
	});

	test("a stored ceiling the form does not recognise starts from inherit", () => {
		expect(policyFromProfile({ ratingCeiling: null, blockPlayback: undefined })).toEqual(INHERITED_POLICY);
		expect(policyFromProfile({ ratingCeiling: "MA-15" })).toEqual(INHERITED_POLICY);
		expect(policyFromProfile({ ratingCeiling: "TV-14", blockProfileCreation: true })).toEqual({
			ratingCeiling: "TV-14",
			blockPlayback: false,
			blockProfileCreation: true,
		});
	});
});

describe("profile policy client validation", () => {
	test("a blocked profile cannot claim to be unrestricted", () => {
		const blocked: ProfilePolicyValues = { ratingCeiling: "unrestricted", blockPlayback: true, blockProfileCreation: false };

		expect(isInvalidPolicy(blocked)).toBe(true);
		expect(isInvalidPolicy({ ...blocked, ratingCeiling: "PG" })).toBe(false);
	});

	test("inheriting or an unrestricted ceiling without blocks is valid", () => {
		expect(isInvalidPolicy(INHERITED_POLICY)).toBe(false);
		expect(isInvalidPolicy({ ...INHERITED_POLICY, ratingCeiling: "unrestricted" })).toBe(false);
	});

	test("the bootstrap hint appears only for restricted profiles", () => {
		expect(isPolicyRestricted({ ratingCeiling: "PG" })).toBe(true);
		expect(isPolicyRestricted({ blockPlayback: true })).toBe(true);
		expect(isPolicyRestricted({ blockProfileCreation: true })).toBe(true);
		expect(isPolicyRestricted({})).toBe(false);
		expect(isPolicyRestricted({ ratingCeiling: null })).toBe(false);
		expect(isPolicyRestricted({ ratingCeiling: "unrestricted", blockPlayback: false })).toBe(false);
	});
});
