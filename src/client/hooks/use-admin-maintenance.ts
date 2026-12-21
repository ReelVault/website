import type { MaintenanceAction, MaintenanceStatus } from "@reelvault/sdk/common";
import type { QueryKey } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import { isRecord } from "@/utils/type-guards";

import { reelvault } from "../client";
import { adminKeys, adminSettingsKeys } from "../utils/query-keys";

/** Poll interval for the fallback while an operation is live. */
const STATUS_POLL_MS = 2_000;
/** Terminal progress stays visible briefly, then the card clears itself. */
const TERMINAL_VISIBLE_MS = 6_000;
/** A stuck operation must not poll forever. */
const MAX_POLLS = 900;

type ProgressListener = () => void;

let currentProgress: MaintenanceStatus | null = null;
const progressListeners = new Set<ProgressListener>();
let clearTimer: ReturnType<typeof setTimeout> | null = null;

function notifyProgress(): void {
	for (const listener of progressListeners) listener();
}

/** Publishes one progress frame from realtime or from the poll fallback. */
export function publishMaintenanceProgress(status: MaintenanceStatus): void {
	if (clearTimer) {
		clearTimeout(clearTimer);
		clearTimer = null;
	}
	currentProgress = status;
	notifyProgress();
	if (status.completed || status.failed) {
		clearTimer = setTimeout(() => {
			clearTimer = null;
			if (currentProgress?.operationId === status.operationId) {
				currentProgress = null;
				notifyProgress();
			}
		}, TERMINAL_VISIBLE_MS);
	}
}

export function clearMaintenanceProgress(): void {
	if (clearTimer) {
		clearTimeout(clearTimer);
		clearTimer = null;
	}
	if (currentProgress === null) return;
	currentProgress = null;
	notifyProgress();
}

export function subscribeMaintenanceProgress(listener: ProgressListener): () => void {
	progressListeners.add(listener);

	return () => progressListeners.delete(listener);
}

export function getMaintenanceProgressSnapshot(): MaintenanceStatus | null {
	return currentProgress;
}

/** Live maintenance progress, shared by the provider's card and any page that needs it. */
export function useMaintenanceProgress(): MaintenanceStatus | null {
	return useSyncExternalStore(subscribeMaintenanceProgress, getMaintenanceProgressSnapshot, getMaintenanceProgressSnapshot);
}

/** True while the operation still needs a poll fallback. */
export function isActiveMaintenance(status: MaintenanceStatus | null): status is MaintenanceStatus {
	return status !== null && !status.completed && !status.failed;
}

/**
 * Polls the server status of a live operation. Realtime is the primary channel;
 * this covers a frame missed during a reconnect. Stops on a terminal status or
 * after a bounded number of attempts.
 */
export async function pollMaintenanceStatus(operationId: string, signal: AbortSignal): Promise<void> {
	for (let attempt = 0; attempt < MAX_POLLS; attempt++) {
		if (signal.aborted) return;
		let status: MaintenanceStatus;
		try {
			status = await reelvault.admin.settings.getMaintenanceStatus(operationId);
		} catch {
			return;
		}

		publishMaintenanceProgress(status);
		if (!isActiveMaintenance(status)) return;
		if (attempt + 1 >= MAX_POLLS) return;

		await new Promise<void>((resolve) => {
			if (signal.aborted) {
				resolve();

				return;
			}
			const timer = setTimeout(() => {
				signal.removeEventListener("abort", onAbort);
				resolve();
			}, STATUS_POLL_MS);
			function onAbort() {
				clearTimeout(timer);
				resolve();
			}
			signal.addEventListener("abort", onAbort, { once: true });
		});
	}
}

/** Exactly the caches a finished maintenance action can change. */
export function maintenanceInvalidationKeys(action: MaintenanceAction): QueryKey[] {
	switch (action) {
		case "settings-import":
		case "settings-reset":
			return [adminSettingsKeys.all, adminKeys.ffmpegCapabilities()];
		case "database-restore":
			return [adminKeys.backups(), adminKeys.databaseMigrations(), adminSettingsKeys.all];
		case "update-install":
		case "update-install-all":
		case "update-rollback":
			return [adminKeys.updateStatus(), adminKeys.updateHistoryAll()];
		default:
			return [];
	}
}

/** A typed confirmation is only complete with both a token and the exact phrase. */
export function isConfirmationReady(token: string | undefined, typed: string, phrase: string): boolean {
	return Boolean(token) && phrase.length > 0 && typed === phrase;
}

export interface MaintenancePlanRow {
	key: string;
	group?: string;
	before: string;
	after: string;
	status: "unchanged" | "changed" | "reset" | "invalid" | "secret-redacted";
	restartRequired: boolean;
	notice?: string;
}

export interface MaintenancePlanSummary {
	changed: number;
	invalid: number;
	restartRequired: boolean;
}

/** Server values are already redacted; render them as text, never evaluate them. */
export function formatPlanValue(value: unknown): string {
	if (value === undefined) return "—";
	if (value === null) return "null";
	if (typeof value === "string") return value;
	if (typeof value === "object") return JSON.stringify(value);
	if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return `${value}`;

	return "—";
}

function isStatus(value: unknown): value is MaintenancePlanRow["status"] {
	return value === "unchanged" || value === "changed" || value === "reset" || value === "invalid" || value === "secret-redacted";
}

function isSettingsPlan(value: unknown): value is {
	kind: "import" | "reset";
	items: Array<{
		key: string;
		group?: string;
		before: unknown;
		after: unknown;
		status: MaintenancePlanRow["status"];
		restartRequired?: boolean;
		sideEffects?: unknown;
		reason?: unknown;
	}>;
	changed: number;
	invalid: number;
	restartRequired: boolean;
} {
	if (!(isRecord(value) && Array.isArray(value.items))) return false;
	return value.items.every(
		(item) => isRecord(item) && typeof item.key === "string" && typeof item.status === "string" && isStatus(item.status),
	);
}

/** Turns the server's settings change plan into display rows; no comparison happens here. */
export function settingsPlanRows(plan: unknown): MaintenancePlanRow[] {
	if (!isSettingsPlan(plan)) return [];

	return plan.items.map((item) => {
		const sideEffects = Array.isArray(item.sideEffects)
			? item.sideEffects.filter((entry): entry is string => typeof entry === "string")
			: [];
		const notice = [...(typeof item.reason === "string" ? [item.reason] : []), ...sideEffects].join(" · ");

		return {
			key: item.key,
			...(typeof item.group === "string" ? { group: item.group } : {}),
			before: formatPlanValue(item.before),
			after: formatPlanValue(item.after),
			status: item.status,
			restartRequired: item.restartRequired === true,
			...(notice !== "" ? { notice } : {}),
		};
	});
}

export function settingsPlanSummary(plan: unknown): MaintenancePlanSummary {
	if (!isSettingsPlan(plan)) return { changed: 0, invalid: 0, restartRequired: false };

	return {
		changed: typeof plan.changed === "number" ? plan.changed : 0,
		invalid: typeof plan.invalid === "number" ? plan.invalid : 0,
		restartRequired: plan.restartRequired,
	};
}

/** Mirrors the SDK's `IncompatibleRollbackPlugin` (missing from the locked 1.6.1 registry package). */
export interface IncompatibleRollbackPluginFact {
	id: string;
	minServerVersion: string;
}

export interface UpdatePlanFacts {
	version: string | null;
	fromVersion: string | null;
	checksum: string | null;
	activeStreams: number | null;
	backupFileName: string | null;
	previousApiContractVersion: string | null;
	previousSchemaVersion: string | null;
	incompatiblePlugins: IncompatibleRollbackPluginFact[];
}

function stringFact(plan: Record<string, unknown>, keys: readonly string[]): string | null {
	for (const key of keys) {
		const value = plan[key];
		if (typeof value === "string" && value !== "") return value;
	}

	return null;
}

function incompatiblePluginsFact(plan: Record<string, unknown>): IncompatibleRollbackPluginFact[] {
	const entries = plan.incompatiblePlugins;
	if (!Array.isArray(entries)) return [];

	return entries.flatMap((entry) => {
		if (!isRecord(entry) || typeof entry.id !== "string" || entry.id === "") return [];
		if (typeof entry.minServerVersion !== "string" || entry.minServerVersion === "") return [];

		return [{ id: entry.id, minServerVersion: entry.minServerVersion }];
	});
}

/** Reads only facts the server published in the update preview plan. */
export function updatePlanFacts(plan: unknown): UpdatePlanFacts {
	if (!isRecord(plan)) {
		return {
			version: null,
			fromVersion: null,
			checksum: null,
			activeStreams: null,
			backupFileName: null,
			previousApiContractVersion: null,
			previousSchemaVersion: null,
			incompatiblePlugins: [],
		};
	}

	const streams = plan.activeStreams;

	return {
		version: stringFact(plan, ["version", "toVersion", "targetVersion"]),
		fromVersion: stringFact(plan, ["fromVersion", "currentVersion"]),
		checksum: stringFact(plan, ["checksum", "sha256"]),
		activeStreams: typeof streams === "number" ? streams : null,
		backupFileName: stringFact(plan, ["backupFileName"]),
		previousApiContractVersion: stringFact(plan, ["previousApiContractVersion"]),
		previousSchemaVersion: stringFact(plan, ["previousSchemaVersion"]),
		incompatiblePlugins: incompatiblePluginsFact(plan),
	};
}
