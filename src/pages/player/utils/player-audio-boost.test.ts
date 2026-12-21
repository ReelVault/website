import { describe, expect, test } from "bun:test";

import {
	applyAudioPipeline,
	applyVolumeToElement,
	disposeAudioBoost,
	EQUALIZER_BANDS,
	getStoredEqualizerConfig,
	isAudioPipelineActive,
	isEqualizerActive,
	MAX_PLAYER_VOLUME,
	saveStoredEqualizerConfig,
	syncMediaElementSettings,
} from "@/pages/player/utils/player-audio-boost";

// Deliberate no-op stub shared by the DOM mocks below; none of these
// callbacks influence the behavior this suite exercises.
const noop = (): void => {
	// Intentionally empty.
};

/** A listener registry pair for the fake window/video elements below. */
function recordListener(map: Map<string, Set<unknown>>) {
	return (type: string, listener: unknown) => {
		const set = map.get(type) ?? new Set<unknown>();
		set.add(listener);
		map.set(type, set);
	};
}

function unrecordListener(map: Map<string, Set<unknown>>) {
	return (type: string, listener: unknown) => {
		map.get(type)?.delete(listener);
	};
}

/** Minimal Web Audio graph that records the gain node's value for volume assertions. */
function installMockAudioContext() {
	let gainValue = 1;

	class MockGainNode {
		gain = {
			value: 1,
			setValueAtTime: (val: number) => {
				gainValue = val;
				this.gain.value = val;
			},
		};
		connect() {
			// Graph wiring is not asserted here.
		}
		disconnect() {
			// Graph wiring is not asserted here.
		}
	}

	class MockBiquadFilterNode {
		type = "peaking";
		frequency = { value: 1000 };
		Q = { value: 1 };
		gain = {
			value: 0,
			setValueAtTime: (val: number) => {
				this.gain.value = val;
			},
		};
		connect() {
			// Graph wiring is not asserted here.
		}
		disconnect() {
			// Graph wiring is not asserted here.
		}
	}

	class MockDynamicsCompressorNode {
		threshold = { value: 0 };
		knee = { value: 0 };
		ratio = { value: 0 };
		attack = { value: 0 };
		release = { value: 0 };
		connect() {
			// Graph wiring is not asserted here.
		}
		disconnect() {
			// Graph wiring is not asserted here.
		}
	}

	class MockSourceNode {
		connect() {
			// Graph wiring is not asserted here.
		}
		disconnect() {
			// Graph wiring is not asserted here.
		}
	}

	class MockAudioContext {
		currentTime = 0;
		state = "running";
		destination = { maxChannelCount: 2, channelCount: 2, channelInterpretation: "speakers" };
		createMediaElementSource() {
			return new MockSourceNode();
		}
		createGain() {
			return new MockGainNode();
		}
		createBiquadFilter() {
			return new MockBiquadFilterNode();
		}
		createDynamicsCompressor() {
			return new MockDynamicsCompressorNode();
		}
		resume = () => Promise.resolve();
	}

	const originalWindow = globalThis.window;
	const originalAudioContext = globalThis.AudioContext;

	globalThis.window = {
		AudioContext: MockAudioContext as unknown as typeof AudioContext,
		addEventListener: noop,
		removeEventListener: noop,
		localStorage: { getItem: () => null, setItem: noop },
	} as unknown as Window & typeof globalThis;
	globalThis.AudioContext = MockAudioContext as unknown as typeof AudioContext;

	return {
		gainValue: () => gainValue,
		restore: () => {
			globalThis.window = originalWindow;
			globalThis.AudioContext = originalAudioContext;
		},
	};
}

describe("player audio boost & equalizer", () => {
	test("MAX_PLAYER_VOLUME is 2 (200%)", () => {
		expect(MAX_PLAYER_VOLUME).toBe(2);
	});

	test("equalizer has 5 defined frequency bands", () => {
		expect(EQUALIZER_BANDS).toHaveLength(5);
		expect(EQUALIZER_BANDS.map((b) => b.frequency)).toEqual([60, 250, 1000, 4000, 12000]);
	});

	test("isEqualizerActive checks preset, compressor, and non-zero gains", () => {
		expect(
			isEqualizerActive({
				preset: "flat",
				gains: [0, 0, 0, 0, 0],
				compressorEnabled: false,
			}),
		).toBe(false);

		expect(
			isEqualizerActive({
				preset: "dialogue",
				gains: [-2, -1, 4, 3, 0],
				compressorEnabled: false,
			}),
		).toBe(true);

		expect(
			isEqualizerActive({
				preset: "flat",
				gains: [0, 0, 0, 0, 0],
				compressorEnabled: true,
			}),
		).toBe(true);

		expect(
			isEqualizerActive({
				preset: "flat",
				gains: [0, 0, 1, 0, 0],
				compressorEnabled: false,
			}),
		).toBe(true);
	});

	test("getStoredEqualizerConfig and saveStoredEqualizerConfig persist properly", () => {
		const originalWindow = globalThis.window;
		const storage = new Map<string, string>();
		// A fresh window object per "page load": the module caches per window, so a new
		// one forces the read back from storage instead of the in-memory copy.
		const loadPage = () => {
			globalThis.window = {
				localStorage: {
					getItem: (key: string) => storage.get(key) ?? null,
					setItem: (key: string, val: string) => storage.set(key, val),
					removeItem: (key: string) => storage.delete(key),
					clear: () => storage.clear(),
				},
			} as unknown as Window & typeof globalThis;
		};
		loadPage();

		try {
			const initial = getStoredEqualizerConfig();
			expect(initial.preset).toBe("flat");
			expect(initial.compressorEnabled).toBe(false);

			saveStoredEqualizerConfig({
				preset: "dialogue",
				gains: [-2, -1, 4, 3, 0],
				compressorEnabled: false,
			});

			loadPage();
			const loaded = getStoredEqualizerConfig();
			expect(loaded.preset).toBe("dialogue");
			expect(loaded.gains).toEqual([-2, -1, 4, 3, 0]);
			expect(loaded.compressorEnabled).toBe(false);
		} finally {
			globalThis.window = originalWindow;
		}
	});

	test("does not initialize audio context when volume <= 1 and EQ is inactive", () => {
		let contextCreated = false;

		// Constructed with `new` by the audio pipeline, so a plain function
		// is enough — instances carry no state this test needs to inspect.
		function mockAudioContext(): void {
			contextCreated = true;
		}

		const originalWindow = globalThis.window;
		const originalAudioContext = globalThis.AudioContext;

		globalThis.window = {
			AudioContext: mockAudioContext as unknown as typeof AudioContext,
			addEventListener: noop,
			removeEventListener: noop,
			localStorage: { getItem: () => null, setItem: noop },
		} as unknown as Window & typeof globalThis;
		globalThis.AudioContext = mockAudioContext as unknown as typeof AudioContext;

		try {
			const fakeVideo = {
				addEventListener: noop,
				removeEventListener: noop,
			} as unknown as HTMLVideoElement;
			applyAudioPipeline(fakeVideo, 0.8, {
				preset: "flat",
				gains: [0, 0, 0, 0, 0],
				compressorEnabled: false,
			});
			expect(contextCreated).toBe(false);
		} finally {
			globalThis.window = originalWindow;
			globalThis.AudioContext = originalAudioContext;
		}
	});

	test("initializes audio pipeline, applies filter gains, routes compressor when requested, and cleans up", () => {
		const connectedFilters: unknown[] = [];
		const filterGains: number[] = [];
		let lastFilterDestination: unknown = null;
		let compressorDestination: unknown = null;
		let gainDestination: unknown = null;
		let volumeGainValue = 1;
		let contextClosed = false;

		class MockGainNode {
			gain = {
				value: 1,
				setValueAtTime: (val: number) => {
					volumeGainValue = val;
					this.gain.value = val;
				},
			};
			connect(dest: unknown) {
				gainDestination = dest;
			}
			disconnect() {
				// No graph resources to release in this mock.
			}
		}

		class MockBiquadFilterNode {
			type = "peaking";
			frequency = { value: 1000 };
			Q = { value: 1 };
			gain = {
				value: 0,
				setValueAtTime: (val: number) => {
					this.gain.value = val;
					filterGains.push(val);
				},
			};
			connect(dest: unknown) {
				connectedFilters.push(dest);
				lastFilterDestination = dest;
			}
			disconnect() {
				lastFilterDestination = null;
			}
		}

		class MockDynamicsCompressorNode {
			threshold = { value: 0 };
			knee = { value: 0 };
			ratio = { value: 0 };
			attack = { value: 0 };
			release = { value: 0 };
			connect(dest: unknown) {
				compressorDestination = dest;
			}
			disconnect() {
				compressorDestination = null;
			}
		}

		class MockSourceNode {
			connect() {
				// The source node wiring is internal to the context mock.
			}
			disconnect() {
				// No resources to release in this mock.
			}
		}

		class MockAudioContext {
			currentTime = 0;
			state = "running";
			destination = {
				maxChannelCount: 6,
				channelCount: 2,
				channelInterpretation: "speakers",
			};
			createMediaElementSource() {
				return new MockSourceNode();
			}
			createGain() {
				return new MockGainNode();
			}
			createBiquadFilter() {
				return new MockBiquadFilterNode();
			}
			createDynamicsCompressor() {
				return new MockDynamicsCompressorNode();
			}
			resume = () => Promise.resolve();
			close = () => {
				contextClosed = true;

				return Promise.resolve();
			};
		}

		const originalWindow = globalThis.window;
		const originalAudioContext = globalThis.AudioContext;

		globalThis.window = {
			AudioContext: MockAudioContext as unknown as typeof AudioContext,
			addEventListener: noop,
			removeEventListener: noop,
			localStorage: { getItem: () => null, setItem: noop },
		} as unknown as Window & typeof globalThis;
		globalThis.AudioContext = MockAudioContext as unknown as typeof AudioContext;

		try {
			const fakeVideo = {
				addEventListener: noop,
				removeEventListener: noop,
			} as unknown as HTMLVideoElement;

			// Apply dialogue preset with volume 1.5
			applyAudioPipeline(fakeVideo, 1.5, {
				preset: "dialogue",
				gains: [-2, -1, 4, 3, 0],
				compressorEnabled: false,
			});

			// The five bands carry the preset's gains, in band order.
			expect(filterGains.slice(-5)).toEqual([-2, -1, 4, 3, 0]);
			expect(connectedFilters.length).toBeGreaterThanOrEqual(5);
			expect(lastFilterDestination).toBeInstanceOf(MockGainNode);
			expect(compressorDestination).toBeNull();
			expect(gainDestination).toBeDefined();
			expect(volumeGainValue).toBe(1.5);

			// Enable compressor (e.g. night mode)
			applyAudioPipeline(fakeVideo, 1.5, {
				preset: "night",
				gains: [-3, -1, 2, 1, -2],
				compressorEnabled: true,
			});

			// Now last filter routes into compressor, compressor into gainNode
			expect(lastFilterDestination).toBeInstanceOf(MockDynamicsCompressorNode);
			expect(compressorDestination).toBeInstanceOf(MockGainNode);

			// Disable compressor again
			applyAudioPipeline(fakeVideo, 1.0, {
				preset: "flat",
				gains: [0, 0, 0, 0, 0],
				compressorEnabled: false,
			});
			expect(lastFilterDestination).toBeInstanceOf(MockGainNode);
			expect(compressorDestination).toBeNull();
			expect(volumeGainValue).toBe(1.0);

			// Dispose resets to a flat bypass; the context stays open because a
			// media element source can only be created once per element.
			disposeAudioBoost(fakeVideo);
			expect(contextClosed).toBe(false);
			expect(filterGains.slice(-5)).toEqual([0, 0, 0, 0, 0]);
			expect(volumeGainValue).toBe(1);
		} finally {
			globalThis.window = originalWindow;
			globalThis.AudioContext = originalAudioContext;
		}
	});

	test("the pipeline survives dispose: re-applying reuses the same nodes, context and listeners are cleaned up", () => {
		let contextsCreated = 0;
		let sourcesCreated = 0;
		let contextClosed = false;
		const filterGains: number[] = [];
		let volumeGainValue = 1;

		class MockGainNode {
			gain = {
				value: 1,
				setValueAtTime: (val: number) => {
					volumeGainValue = val;
				},
			};
			connect() {
				// No graph assertion needs the destination in this test.
			}
			disconnect() {
				// No graph resources to release in this mock.
			}
		}

		class MockBiquadFilterNode {
			type = "peaking";
			frequency = { value: 1000 };
			Q = { value: 1 };
			gain = {
				value: 0,
				setValueAtTime: (val: number) => {
					filterGains.push(val);
				},
			};
			connect() {
				// No graph assertion needs the destination in this test.
			}
			disconnect() {
				// No graph resources to release in this mock.
			}
		}

		class MockDynamicsCompressorNode {
			threshold = { value: 0 };
			knee = { value: 0 };
			ratio = { value: 0 };
			attack = { value: 0 };
			release = { value: 0 };
			connect() {
				// No graph assertion needs the destination in this test.
			}
			disconnect() {
				// No graph resources to release in this mock.
			}
		}

		class MockSourceNode {
			connect() {
				// The source node wiring is internal to the context mock.
			}
			disconnect() {
				// No graph resources to release in this mock.
			}
		}

		class MockAudioContext {
			currentTime = 0;
			state = "running";
			destination = { maxChannelCount: 0, channelCount: 2, channelInterpretation: "speakers" };
			constructor() {
				contextsCreated += 1;
			}
			createMediaElementSource() {
				sourcesCreated += 1;

				return new MockSourceNode();
			}
			createGain() {
				return new MockGainNode();
			}
			createBiquadFilter() {
				return new MockBiquadFilterNode();
			}
			createDynamicsCompressor() {
				return new MockDynamicsCompressorNode();
			}
			resume = () => Promise.resolve();
			close = () => {
				contextClosed = true;

				return Promise.resolve();
			};
		}

		const windowListeners = new Map<string, Set<unknown>>();
		const videoListeners = new Map<string, Set<unknown>>();

		const originalWindow = globalThis.window;
		const originalAudioContext = globalThis.AudioContext;

		globalThis.window = {
			AudioContext: MockAudioContext as unknown as typeof AudioContext,
			addEventListener: recordListener(windowListeners),
			removeEventListener: unrecordListener(windowListeners),
			localStorage: { getItem: () => null, setItem: noop },
		} as unknown as Window & typeof globalThis;
		globalThis.AudioContext = MockAudioContext as unknown as typeof AudioContext;

		try {
			const fakeVideo = {
				addEventListener: recordListener(videoListeners),
				removeEventListener: unrecordListener(videoListeners),
			} as unknown as HTMLVideoElement;

			applyAudioPipeline(fakeVideo, 1.5, { preset: "dialogue", gains: [-2, -1, 4, 3, 0], compressorEnabled: false });
			expect(contextsCreated).toBe(1);
			expect(sourcesCreated).toBe(1);
			expect(windowListeners.get("pointerdown")?.size).toBe(1);
			expect(videoListeners.get("play")?.size).toBe(1);

			disposeAudioBoost(fakeVideo);

			// Flat bypass, context alive, gesture listeners detached, graph still owned by the element.
			expect(contextClosed).toBe(false);
			expect(filterGains.slice(-5)).toEqual([0, 0, 0, 0, 0]);
			expect(volumeGainValue).toBe(1);
			expect(windowListeners.get("pointerdown")?.size ?? 0).toBe(0);
			expect(windowListeners.get("keydown")?.size ?? 0).toBe(0);
			expect(videoListeners.get("play")?.size ?? 0).toBe(0);
			expect(isAudioPipelineActive(fakeVideo)).toBe(true);

			// Re-applying boost reuses the surviving graph instead of failing to re-create the element source.
			applyAudioPipeline(fakeVideo, 1.5, { preset: "dialogue", gains: [-2, -1, 4, 3, 0], compressorEnabled: false });
			expect(contextsCreated).toBe(1);
			expect(sourcesCreated).toBe(1);
			expect(filterGains.slice(-5)).toEqual([-2, -1, 4, 3, 0]);
			expect(volumeGainValue).toBe(1.5);
		} finally {
			globalThis.window = originalWindow;
			globalThis.AudioContext = originalAudioContext;
		}
	});

	test("falls back to the Web Audio gain when the native video volume setter is ignored", () => {
		const mockAudio = installMockAudioContext();

		try {
			const readOnlyVideo = {
				get volume() {
					return 1;
				},
				set volume(_value: number) {
					// iOS Safari ignores video.volume assignments.
				},
				muted: false,
				playbackRate: 1,
				addEventListener: noop,
				removeEventListener: noop,
			} as unknown as HTMLVideoElement;

			applyVolumeToElement(readOnlyVideo, 0.5);

			expect(isAudioPipelineActive(readOnlyVideo)).toBe(true);
			expect(mockAudio.gainValue()).toBe(0.5);
		} finally {
			mockAudio.restore();
		}
	});

	test("applies stored volume through the Web Audio gain when the native setter is read-only", () => {
		const mockAudio = installMockAudioContext();

		try {
			const readOnlyVideo = {
				get volume() {
					return 1;
				},
				set volume(_value: number) {
					// iOS Safari ignores video.volume assignments.
				},
				muted: false,
				playbackRate: 1,
				addEventListener: noop,
				removeEventListener: noop,
			} as unknown as HTMLVideoElement;

			syncMediaElementSettings(readOnlyVideo, { volume: 0.4, isMuted: false, playbackRate: 1.25 });

			expect(isAudioPipelineActive(readOnlyVideo)).toBe(true);
			expect(mockAudio.gainValue()).toBe(0.4);
			expect(readOnlyVideo.playbackRate).toBe(1.25);
		} finally {
			mockAudio.restore();
		}
	});

	test("keeps native video.volume when the setter works and no boost or equalizer is active", () => {
		const mockAudio = installMockAudioContext();

		try {
			const video = {
				volume: 1,
				muted: false,
				playbackRate: 1,
				addEventListener: noop,
				removeEventListener: noop,
			} as unknown as HTMLVideoElement;

			applyVolumeToElement(video, 0.4);

			expect(isAudioPipelineActive(video)).toBe(false);
			expect(video.volume).toBe(0.4);
			expect(mockAudio.gainValue()).toBe(1);
		} finally {
			mockAudio.restore();
		}
	});
});
