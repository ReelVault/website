import type { CreateProfile, Profile, UpdateProfile } from "@reelvault/sdk";

/** Server vocabulary for a profile's rating ceiling; `unrestricted` is explicit, not inherited. */
export const RATING_CEILING_OPTIONS = [
	"G",
	"PG",
	"PG-13",
	"R",
	"NC-17",
	"TV-Y",
	"TV-Y7",
	"TV-G",
	"TV-PG",
	"TV-14",
	"TV-MA",
	"unrestricted",
] as const;

export type RatingCeiling = (typeof RATING_CEILING_OPTIONS)[number];

/** Form-only value: inherit means the server decides, so no ceiling is sent. */
export const INHERIT_RATING = "inherit";
export const UNRESTRICTED_RATING: RatingCeiling = "unrestricted";

export interface ProfilePolicyValues {
	ratingCeiling: RatingCeiling | typeof INHERIT_RATING;
	blockPlayback: boolean;
	blockProfileCreation: boolean;
}

export const INHERITED_POLICY: ProfilePolicyValues = {
	ratingCeiling: INHERIT_RATING,
	blockPlayback: false,
	blockProfileCreation: false,
};

/** Policy facts as published by the server (profile list, /me and bootstrap). */
export type ProfilePolicyFacts = Partial<Pick<Profile, "ratingCeiling" | "blockPlayback" | "blockProfileCreation">>;

export type ProfilePolicyCreate = Pick<CreateProfile, "ratingCeiling" | "blockPlayback" | "blockProfileCreation">;
export type ProfilePolicyUpdate = Pick<UpdateProfile, "ratingCeiling" | "blockPlayback" | "blockProfileCreation">;

/** Old servers may omit the policy columns; the form then starts from inherit. */
export function policyFromProfile(profile: ProfilePolicyFacts): ProfilePolicyValues {
	const ceiling = RATING_CEILING_OPTIONS.find((option) => option === profile.ratingCeiling);

	return {
		ratingCeiling: ceiling ?? INHERIT_RATING,
		blockPlayback: profile.blockPlayback === true,
		blockProfileCreation: profile.blockProfileCreation === true,
	};
}

/** Create bodies omit inherited policy fields: omitted and null both mean inherit. */
export function buildCreatePolicy(values: ProfilePolicyValues): ProfilePolicyCreate {
	return {
		...(values.ratingCeiling !== INHERIT_RATING ? { ratingCeiling: values.ratingCeiling } : {}),
		...(values.blockPlayback ? { blockPlayback: true } : {}),
		...(values.blockProfileCreation ? { blockProfileCreation: true } : {}),
	};
}

/** Updates send only changed fields; returning to inherit must send null to clear a stored ceiling. */
export function buildUpdatePolicy(current: ProfilePolicyValues, next: ProfilePolicyValues): ProfilePolicyUpdate {
	return {
		...(next.ratingCeiling !== current.ratingCeiling
			? { ratingCeiling: next.ratingCeiling === INHERIT_RATING ? null : next.ratingCeiling }
			: {}),
		...(next.blockPlayback !== current.blockPlayback ? { blockPlayback: next.blockPlayback } : {}),
		...(next.blockProfileCreation !== current.blockProfileCreation ? { blockProfileCreation: next.blockProfileCreation } : {}),
	};
}

/** A hint is only informational: a profile may be restricted by a ceiling or by either block. */
export function isPolicyRestricted(profile: ProfilePolicyFacts): boolean {
	return (
		(typeof profile.ratingCeiling === "string" && profile.ratingCeiling !== UNRESTRICTED_RATING) ||
		profile.blockPlayback === true ||
		profile.blockProfileCreation === true
	);
}

/** A blocked profile cannot also claim to be unrestricted; the server still decides the outcome. */
export function isInvalidPolicy(values: ProfilePolicyValues): boolean {
	return (values.blockPlayback || values.blockProfileCreation) && values.ratingCeiling === UNRESTRICTED_RATING;
}
