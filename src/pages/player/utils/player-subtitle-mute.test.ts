import { describe, expect, test } from "bun:test";

import { INITIAL_SUBTITLE_MUTE_STATE, type SubtitleMuteState, subtitleSelectionOnMute } from "@/pages/player/utils/player-subtitle-mute";

const mute = (currentId: string | undefined, trackIds: readonly string[], state: SubtitleMuteState = INITIAL_SUBTITLE_MUTE_STATE) =>
	subtitleSelectionOnMute({ wasMuted: false, muted: true, currentId, trackIds, state });
const unmute = (currentId: string | undefined, state: SubtitleMuteState) =>
	subtitleSelectionOnMute({ wasMuted: true, muted: false, currentId, trackIds: ["en", "pl"], state });

describe("subtitles follow mute", () => {
	test("muting turns subtitles on when they were off and a track exists", () => {
		const result = mute(undefined, ["en", "pl"]);

		expect(result.id).toBe("en");
		expect(result.state.restoreId).toBeUndefined();
	});

	test("unmuting restores the previous selection", () => {
		const muted = mute("pl", ["en"]);

		expect(muted.id).toBe("pl");
		expect(unmute("pl", muted.state).id).toBe("pl");

		const enabled = mute(undefined, ["en"]);
		expect(unmute("en", enabled.state).id).toBeUndefined();
	});

	test("an explicit choice while muted wins over restoration", () => {
		const muted = mute(undefined, ["en", "pl"]);
		const explicit = { ...muted.state, explicitChoice: true };

		expect(unmute("pl", explicit).id).toBe("pl");

		const turnedOff = subtitleSelectionOnMute({
			wasMuted: true,
			muted: true,
			currentId: "pl",
			trackIds: ["en", "pl"],
			state: explicit,
		});
		expect(turnedOff.id).toBe("pl");
	});

	test("no subtitle track means nothing changes", () => {
		const result = mute(undefined, []);

		expect(result.id).toBeUndefined();
		expect(unmute(undefined, result.state).id).toBeUndefined();
	});

	test("repeated mute calls do not restart the restore state", () => {
		const muted = mute("en", ["pl"]);
		const repeated = subtitleSelectionOnMute({
			wasMuted: true,
			muted: true,
			currentId: "en",
			trackIds: ["pl"],
			state: muted.state,
		});

		expect(repeated).toEqual(muted);
	});
});
