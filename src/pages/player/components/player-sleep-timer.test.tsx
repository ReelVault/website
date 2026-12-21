import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

import type { PlayerCastPhase } from "../player-context";
import { setSleepTimer } from "../utils/player-sleep-timer";

/**
 * While casting, the local element is held paused and the receiver plays, so
 * a minute-based sleep timer expiring must pause the remote player — the
 * local pause alone would leave the TV playing.
 */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const localPauseMock = mock(() => undefined);
const playOrPauseMock = mock(() => undefined);
let castPhase: PlayerCastPhase = "idle";
let remotePaused = true;

await mock.module("@/pages/player/player-context", () => ({
	usePlayerActions: () => ({
		videoRef: { current: { pause: localPauseMock } },
		setUserPlayIntent: mock(() => undefined),
	}),
	usePlayerCast: () => ({ phase: castPhase }),
}));

await mock.module("@/pages/player/utils/cast-sender", () => ({
	getRemoteCast: () => ({ player: { isPaused: remotePaused }, controller: { playOrPause: playOrPauseMock } }),
}));

const { act, cleanup, render, waitFor } = await import("@testing-library/react");
const { PlayerSleepTimerController } = await import("@/pages/player/components/player-sleep-timer");

function armExpiringTimer(): void {
	setSleepTimer({ kind: "timer", minutes: 1, endsAt: Date.now() + 10 });
}

afterEach(() => {
	cleanup();
	setSleepTimer({ kind: "off" });
	localPauseMock.mockClear();
	playOrPauseMock.mockClear();
});

describe("player sleep timer during cast", () => {
	test("expiry pauses the remote player while casting", async () => {
		castPhase = "casting";
		remotePaused = false;
		render(<PlayerSleepTimerController />);

		act(() => armExpiringTimer());

		await waitFor(() => expect(playOrPauseMock).toHaveBeenCalledTimes(1));
		expect(localPauseMock).toHaveBeenCalled();
	});

	test("expiry leaves an already-paused remote player alone", async () => {
		castPhase = "casting";
		remotePaused = true;
		render(<PlayerSleepTimerController />);

		act(() => armExpiringTimer());

		await waitFor(() => expect(localPauseMock).toHaveBeenCalled());
		expect(playOrPauseMock).not.toHaveBeenCalled();
	});

	test("expiry without casting pauses only the local element", async () => {
		castPhase = "idle";
		remotePaused = false;
		render(<PlayerSleepTimerController />);

		act(() => armExpiringTimer());

		await waitFor(() => expect(localPauseMock).toHaveBeenCalled());
		expect(playOrPauseMock).not.toHaveBeenCalled();
	});
});
