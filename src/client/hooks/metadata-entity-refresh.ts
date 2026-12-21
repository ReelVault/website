import type { QueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { mePlaybackKeys, metadataKeys } from "../utils/query-keys";
import { TERMINAL_OPERATION_STATUSES } from "../utils/worker-status";

/**
 * Per-title refresh actions. Kept apart from `use-admin-metadata` so user-facing
 * title cards can load them on click instead of pulling the admin hook graph
 * (and its base-ui controls) into every poster grid.
 */

function invalidateEntity(queryClient: QueryClient, metadataId: string): Promise<unknown[]> {
	// The refresh job runs server-side async — revalidating the entity's own
	// queries plus the admin list is enough; blasting metadataKeys.all would
	// refetch every library grid/rail/collection in the cache for data that
	// isn't updated yet anyway.
	return Promise.all([
		queryClient.invalidateQueries({ queryKey: metadataKeys.byId(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.details(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.cast(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
	]);
}

/**
 * Synchronous per-title invalidation for writes that already landed (editor
 * save/delete, merge, split): every cached query whose key carries one of the
 * ids as a segment — byId/details/cast/related/person/collection shapes, the
 * admin editor, and cross-domain keys keyed by the title — plus the shared
 * card-state batch entry and the admin list. Poster-card sets carry their ids as one array segment
 * (`metadataKeys.cards`), so array segments match element-wise too. Untouched
 * titles and domain-wide lists are left alone, unlike a `metadataKeys.all`
 * blast. List queries keyed by a library/filter object do not carry the id as
 * a segment and refresh on their own staleTime instead.
 */
export function invalidateMetadataEntities(queryClient: QueryClient, metadataIds: readonly string[]): Promise<unknown[]> {
	const ids = new Set(metadataIds);
	const carriesId = (part: unknown): boolean =>
		typeof part === "string" ? ids.has(part) : Array.isArray(part) && part.some((entry) => typeof entry === "string" && ids.has(entry));

	return Promise.all([
		queryClient.invalidateQueries({
			predicate: (query) => query.queryKey.some(carriesId),
		}),
		// Card profile state lives in the one shared batch entry (no per-title
		// key segment to match), so it invalidates explicitly; its single
		// refetch refreshes every mounted card at once.
		queryClient.invalidateQueries({ queryKey: mePlaybackKeys.titleStates() }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
	]);
}

export interface RefreshMetadataOptions {
	/** Checked after the request settles so a caller that left gets no toast and no revalidation. */
	isCancelled?: () => boolean;
}

export async function refreshMetadataEntity(
	queryClient: QueryClient,
	metadataId: string,
	options: RefreshMetadataOptions = {},
): Promise<void> {
	const isCancelled = options.isCancelled ?? (() => false);
	try {
		await reelvault.metadata.refresh(metadataId, { scope: "all" });
	} catch (error) {
		// The caller left while the request was in flight: its outcome is
		// not a failure to report on the page it moved to.
		if (isCancelled()) return;
		toastError(m.toast_metadata_refresh_schedule_failed(), error);

		return;
	}

	if (isCancelled()) return;
	toast.success(m.toast_metadata_refresh_scheduled());
	await invalidateEntity(queryClient, metadataId);
}

export interface OperationPollOptions {
	/** Interval between status reads. */
	pollMs?: number;
	/** Status reads before a still-running operation is given up on. */
	maxPolls?: number;
	/** Consecutive failed status reads before the operation counts as unreachable. */
	maxConsecutiveFailures?: number;
	/** Checked every round (and during the wait between rounds); stops the poll. */
	isCancelled?: () => boolean;
}

/** Interval between operation-status polls while a queued refresh settles. */
const OPERATION_POLL_MS = 2_000;
/** Poll rounds before a still-running operation is reported as not settled. */
const OPERATION_MAX_POLLS = 150;
/** Failed status reads in a row after which the operation is unreachable, not pending. */
const OPERATION_MAX_CONSECUTIVE_FAILURES = 3;

/** Sleeps in short slices so a cancellation lands promptly instead of after the whole interval. */
function sleepUnlessCancelled(ms: number, isCancelled: () => boolean): Promise<void> {
	return new Promise((resolve) => {
		let remaining = ms;
		const tick = (): void => {
			if (isCancelled() || remaining <= 0) {
				resolve();

				return;
			}
			const step = Math.min(remaining, 50);
			remaining -= step;
			setTimeout(tick, step);
		};

		tick();
	});
}

/**
 * How a poll settled: a terminal worker status came back, the caller
 * cancelled the wait (its view went away), or the wait gave up — budget ran
 * out or the status endpoint kept failing. Cancellation is its own outcome,
 * never a failure: the queued operation usually keeps running server-side.
 */
type OperationPollResult = { outcome: "terminal"; status: string } | { outcome: "cancelled" } | { outcome: "unsettled" };

/**
 * Waits for a queued worker operation to reach a terminal status. A 202 only
 * queues the work, so callers must not claim the outcome before this settles.
 * A status read that cannot succeed ends `unsettled` after the failure
 * budget, not as pending forever; a cancelled wait ends `cancelled` at once.
 */
export async function pollOperationUntilTerminal(operationId: string, options: OperationPollOptions = {}): Promise<OperationPollResult> {
	const pollMs = options.pollMs ?? OPERATION_POLL_MS;
	const maxPolls = options.maxPolls ?? OPERATION_MAX_POLLS;
	const maxConsecutiveFailures = options.maxConsecutiveFailures ?? OPERATION_MAX_CONSECUTIVE_FAILURES;
	const isCancelled = options.isCancelled ?? (() => false);
	let consecutiveFailures = 0;

	for (let round = 0; round < maxPolls; round += 1) {
		if (isCancelled()) return { outcome: "cancelled" };
		if (round > 0) {
			await sleepUnlessCancelled(pollMs, isCancelled);
			if (isCancelled()) return { outcome: "cancelled" };
		}

		try {
			const operation = await reelvault.admin.workers.getOperation(operationId);
			consecutiveFailures = 0;
			if (TERMINAL_OPERATION_STATUSES.has(operation.status)) return { outcome: "terminal", status: operation.status };
		} catch {
			consecutiveFailures += 1;
			if (consecutiveFailures >= maxConsecutiveFailures) return { outcome: "unsettled" };
		}
	}

	return { outcome: "unsettled" };
}

export interface RefreshMetadataImagesOptions extends OperationPollOptions {
	/** Announce the queued job right after the 202, before the operation settles. */
	announceQueued?: boolean;
	/** Claim the forced download once the operation completes (default: true). */
	announceCompletion?: boolean;
}

export async function refreshMetadataImagesEntity(
	queryClient: QueryClient,
	metadataId: string,
	options: RefreshMetadataImagesOptions = {},
): Promise<void> {
	const isCancelled = options.isCancelled ?? (() => false);
	let operationId: string;
	try {
		({ operationId } = await reelvault.metadata.refresh(metadataId, { scope: "images" }));
	} catch (error) {
		// The caller left while the queue request was in flight: its outcome
		// is not a failure to report on the page it moved to.
		if (isCancelled()) return;
		toastError(m.toast_artwork_fetch_failed(), error);

		return;
	}

	if (isCancelled()) return;
	if (options.announceQueued) toast.success(m.toast_artwork_refresh_scheduled());

	// The 202 only queues the refresh: success is claimed (and the entity
	// revalidated) once the operation actually completes, like the bulk path.
	// A cancelled wait stays silent — the operation usually still completes
	// server-side, and the caller already left.
	const result = await pollOperationUntilTerminal(operationId, options);
	if (result.outcome === "cancelled" || isCancelled()) return;
	if (result.outcome !== "terminal" || result.status !== "completed") {
		toast.error(m.toast_artwork_fetch_failed());

		return;
	}

	if (options.announceCompletion !== false) toast.success(m.hooks_artwork_force_fetched());
	await invalidateEntity(queryClient, metadataId);
}
