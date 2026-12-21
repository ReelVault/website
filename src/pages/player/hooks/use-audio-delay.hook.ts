import { type RefObject, useEffect, useRef } from "react";

import { detach, noopCleanup } from "@/lib/detach";

import { applicableAudioDelay, AUDIO_DELAY_MAX } from "../utils/player-audio-delay";

interface AudioDelayGraph {
	context: AudioContext;
	source: MediaElementAudioSourceNode;
	delay: DelayNode;
	video: HTMLVideoElement;
	resume: () => void;
}

function createGraph(video: HTMLVideoElement): AudioDelayGraph | undefined {
	if (typeof AudioContext === "undefined") return undefined;

	let context: AudioContext | undefined;
	try {
		const audioContext = new AudioContext();
		context = audioContext;
		const source = audioContext.createMediaElementSource(video);
		const delay = audioContext.createDelay(AUDIO_DELAY_MAX);
		source.connect(delay);
		delay.connect(audioContext.destination);
		const resume = () => {
			if (audioContext.state === "suspended") detach(() => audioContext.resume());
		};
		const graph: AudioDelayGraph = { context: audioContext, source, delay, video, resume };
		video.addEventListener("play", resume);
		resume();

		return graph;
	} catch (error) {
		console.warn("Web Audio delay is unavailable for this video", error);
		const failedContext = context;
		if (failedContext) detach(() => failedContext.close());

		return undefined;
	}
}

/**
 * Shifts the audio of the current <video> without touching hls.js or reloading
 * the stream. Only non-negative delay maps to a DelayNode (see
 * `applicableAudioDelay`); the graph is created on first use and kept for the
 * lifetime of the element, because a media element can only be routed once.
 */
export function useAudioDelayApplication(videoRef: RefObject<HTMLVideoElement | null>, delay: number): void {
	const graphRef = useRef<AudioDelayGraph | null>(null);
	const applied = applicableAudioDelay(delay);

	useEffect(() => {
		const existing = graphRef.current;
		if (existing) {
			existing.delay.delayTime.value = applied;

			return noopCleanup;
		}

		const video = videoRef.current;
		if (!video || applied === 0) return noopCleanup;

		const graph = createGraph(video);
		if (!graph) return noopCleanup;
		graphRef.current = graph;
		graph.delay.delayTime.value = applied;

		return noopCleanup;
	}, [applied, videoRef]);

	useEffect(
		() => () => {
			const graph = graphRef.current;
			if (!graph) return;

			graphRef.current = null;
			graph.video.removeEventListener("play", graph.resume);
			graph.source.disconnect();
			graph.delay.disconnect();
			detach(() => graph.context.close());
		},
		[],
	);
}
