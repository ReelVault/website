import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { getReelVaultApiUrl, reelvault } from "@/client/client";
import { mediaKeys } from "@/client/utils/query-keys";
import { detach } from "@/lib/detach";
import { prefetchUrls } from "../utils/player-preview";
import { parseVttTimestamp } from "../utils/vtt-timestamp";

export interface TrickplayCue {
	startTime: number;
	endTime: number;
	url: string;
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface TrickplayFrame {
	found: boolean;
	url?: string;
	x?: number;
	y?: number;
	width?: number;
	height?: number;
}

const CRLF_REGEX = /\r\n/g;
const CR_REGEX = /\r/g;
const DOUBLE_NEWLINE_SPLIT_REGEX = /\n\n+/;
const TRAILING_SLASH_REGEX = /\/$/;

/** Parses one WebVTT block into a cue; returns null for blocks that are not cues (header, notes, malformed timing). */
function parseCueBlock(block: string, baseApiUrl: string): TrickplayCue | null {
	const trimmed = block.trim();
	if (!trimmed || trimmed.startsWith("WEBVTT")) return null;

	const lines = trimmed.split("\n");
	const timeLineIndex = lines.findIndex((line) => line.includes("-->"));
	const timeLine = timeLineIndex === -1 ? undefined : lines[timeLineIndex];
	if (!timeLine) return null;

	const [startStr, endStr] = timeLine.split("-->").map((s) => s.trim().split(" ")[0]);
	if (!(startStr && endStr)) return null;

	const startTime = parseVttTimestamp(startStr);
	const endTime = parseVttTimestamp(endStr);
	if (startTime === null || endTime === null) return null;

	// Payload line: e.g. /v1/media-files/xyz/artifacts/abc#xywh=0,0,160,90
	const payloadLine = lines
		.slice(timeLineIndex + 1)
		.join(" ")
		.trim();
	if (!payloadLine) return null;

	const hashIndex = payloadLine.indexOf("#xywh=");
	const rawUrl = hashIndex === -1 ? payloadLine : payloadLine.slice(0, hashIndex);
	const url =
		rawUrl.startsWith("http://") || rawUrl.startsWith("https://") ? rawUrl : `${baseApiUrl}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;

	// Without #xywh the cue is a single frame image, so it gets the default thumbnail rectangle.
	if (hashIndex === -1) return { startTime, endTime, url, x: 0, y: 0, width: 160, height: 90 };

	const [xStr, yStr, wStr, hStr] = payloadLine.slice(hashIndex + 6).split(",");

	return {
		startTime,
		endTime,
		url,
		x: Number.parseInt(xStr ?? "0", 10) || 0,
		y: Number.parseInt(yStr ?? "0", 10) || 0,
		width: Number.parseInt(wStr ?? "160", 10) || 160,
		height: Number.parseInt(hStr ?? "90", 10) || 90,
	};
}

export function parseTrickplayVtt(vttContent: string): TrickplayCue[] {
	if (!vttContent || typeof vttContent !== "string") return [];

	const normalized = vttContent.replace(CRLF_REGEX, "\n").replace(CR_REGEX, "\n");
	const blocks = normalized.split(DOUBLE_NEWLINE_SPLIT_REGEX);
	const baseApiUrl = getReelVaultApiUrl().replace(TRAILING_SLASH_REGEX, "");

	const cues: TrickplayCue[] = [];
	for (const block of blocks) {
		const cue = parseCueBlock(block, baseApiUrl);
		if (cue) cues.push(cue);
	}

	return cues;
}

async function refreshTrickplayArtifacts(
	queryClient: QueryClient,
	mediaFileId: string,
	trickplayVttArtifactId: string | undefined,
	onSettled: () => void,
): Promise<void> {
	try {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: mediaKeys.artifacts(mediaFileId) }),
			queryClient.invalidateQueries({ queryKey: mediaKeys.artifactContent(mediaFileId, trickplayVttArtifactId) }),
		]);
	} finally {
		onSettled();
	}
}

export function usePlayerTrickplay(mediaFileId?: string, options?: { enabled?: boolean }) {
	const enabled = options?.enabled !== false;
	const queryClient = useQueryClient();

	// 1. Fetch artifacts list
	const artifactsQuery = useQuery({
		queryKey: mediaKeys.artifacts(mediaFileId),
		queryFn: async () => {
			if (!mediaFileId) return [];

			return await reelvault.media.getArtifacts(mediaFileId);
		},
		enabled: enabled && Boolean(mediaFileId),
		staleTime: 5 * 60 * 1000,
	});

	const trickplayVttArtifact = artifactsQuery.data?.find(
		(a) => a.kind === "trickplay" && (a.contentType.includes("vtt") || a.url.endsWith(".vtt")),
	);

	// 2. Fetch VTT content if available
	const vttContentQuery = useQuery({
		queryKey: mediaKeys.artifactContent(mediaFileId, trickplayVttArtifact?.id),
		queryFn: async () => {
			if (!(mediaFileId && trickplayVttArtifact)) return [];

			const res = await reelvault.media.getArtifact(mediaFileId, trickplayVttArtifact.id);
			let text: string;
			if (typeof res === "string") text = res;
			else if (res instanceof Blob) text = await res.text();
			else text = String(res);

			// Cache the parsed cues, not the raw VTT: the string is freed after
			// parsing, and every consumer shares the one parsed array instead
			// of re-parsing per observer via `select`.
			return text ? parseTrickplayVtt(text) : [];
		},
		enabled: enabled && Boolean(mediaFileId && trickplayVttArtifact),
		staleTime: Number.POSITIVE_INFINITY,
	});

	const cues = vttContentQuery.data ?? [];
	// A cached VTT can point at sprites removed by a regeneration; once a sprite
	// fails to load, stop asking for it until the artifact list refreshes.
	const [unavailableSprites, setUnavailableSprites] = useState<ReadonlySet<string>>(() => new Set());
	const refreshingSpritesRef = useRef(false);

	const markSpriteUnavailable = (url: string) => {
		setUnavailableSprites((previous) => (previous.has(url) ? previous : new Set(previous).add(url)));

		// A deleted sprite means the cached list/VTT is stale (a regeneration
		// assigns new artifact ids): refetch both so the next hover uses the
		// fresh sprites instead of 404ing on every stale cue. The ref allows
		// one refresh per failure window, not one per failed sprite.
		if (!(enabled && mediaFileId) || refreshingSpritesRef.current) return;
		refreshingSpritesRef.current = true;
		detach(
			refreshTrickplayArtifacts(queryClient, mediaFileId, trickplayVttArtifact?.id, () => {
				refreshingSpritesRef.current = false;
			}),
		);
	};

	const getThumbnailAt = (timeSeconds: number): TrickplayFrame => {
		if (cues.length === 0) return { found: false };

		let low = 0;
		let high = cues.length - 1;
		while (low <= high) {
			const mid = (low + high) >> 1;
			const cue = cues[mid];
			if (!cue) break;

			if (timeSeconds < cue.startTime) {
				high = mid - 1;
			} else if (timeSeconds >= cue.endTime) {
				low = mid + 1;
			} else if (unavailableSprites.has(cue.url)) {
				return { found: false };
			} else {
				return {
					found: true,
					url: cue.url,
					x: cue.x,
					y: cue.y,
					width: cue.width,
					height: cue.height,
				};
			}
		}

		return { found: false };
	};

	/** Bounded neighbourhood for prefetch mode — never one request per pointer pixel. */
	const getPrefetchFrames = (timeSeconds: number): TrickplayFrame[] => {
		if (cues.length === 0) return [];

		const exact = cues.findIndex((cue) => timeSeconds >= cue.startTime && timeSeconds < cue.endTime);
		const center = exact === -1 ? 0 : exact;
		const start = Math.max(0, center - 1);
		const end = Math.min(cues.length, center + 2);

		return cues
			.slice(start, end)
			.filter((cue) => !unavailableSprites.has(cue.url))
			.map((cue) => ({
				found: true,
				url: cue.url,
				x: cue.x,
				y: cue.y,
				width: cue.width,
				height: cue.height,
			}));
	};

	return {
		hasTrickplay: cues.length > 0,
		getThumbnailAt,
		getPrefetchFrames,
		markSpriteUnavailable,
	};
}

/**
 * Prefetches a bounded set of trickplay sprites and aborts the previous batch
 * as soon as the preview moves on, the mode changes, or the player unmounts.
 */
export function useTrickplayPrefetch(getFrames: (timeSeconds: number) => TrickplayFrame[], enabled: boolean) {
	const controllerRef = useRef<AbortController | null>(null);

	const cancel = () => {
		controllerRef.current?.abort();
		controllerRef.current = null;
	};

	const prefetch = (timeSeconds: number) => {
		cancel();
		if (!enabled) return;

		const urls = prefetchUrls(getFrames(timeSeconds));
		if (urls.length === 0) return;

		const controller = new AbortController();
		controllerRef.current = controller;
		for (const url of urls) {
			detach(() => fetch(url, { signal: controller.signal, credentials: "include" }));
		}
	};

	useEffect(() => {
		if (!enabled) {
			controllerRef.current?.abort();
			controllerRef.current = null;
		}

		return () => {
			controllerRef.current?.abort();
			controllerRef.current = null;
		};
	}, [enabled]);

	return { prefetch, cancel };
}
