export interface FeedbackEvent {
	id: number;
	type: "play" | "pause" | "volume" | "seek" | "speed" | "subtitles" | "fullscreen";
	value?: number | string | boolean;
	label?: string;
	delta?: number;
}

let feedbackListeners: Array<(event: FeedbackEvent) => void> = [];
let feedbackIdCounter = 0;

export function showPlayerFeedback(event: Omit<FeedbackEvent, "id">) {
	const fullEvent: FeedbackEvent = {
		...event,
		id: ++feedbackIdCounter,
	};
	for (const listener of feedbackListeners) {
		listener(fullEvent);
	}
}

export function subscribePlayerFeedback(listener: (event: FeedbackEvent) => void): () => void {
	feedbackListeners.push(listener);

	return () => {
		feedbackListeners = feedbackListeners.filter((current) => current !== listener);
	};
}
