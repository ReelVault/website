export type SetupStepId = "token" | "account" | "confirm" | "profile" | "plugins" | "libraries";

const SETUP_STEPS_WITH_TOKEN: readonly SetupStepId[] = ["token", "account", "confirm", "profile", "plugins", "libraries"];
const SETUP_STEPS_DEFAULT: readonly SetupStepId[] = ["account", "confirm", "profile", "plugins", "libraries"];

/** The optional profile step always follows admin creation, which grants the session needed by the profiles API. */
export function setupStepOrder(tokenRequired: boolean): readonly SetupStepId[] {
	return tokenRequired ? SETUP_STEPS_WITH_TOKEN : SETUP_STEPS_DEFAULT;
}
