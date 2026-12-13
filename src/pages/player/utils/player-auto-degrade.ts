/** Above this bandwidth estimate the connection is fine — a stall is not a reason to degrade. */
export const AUTO_DEGRADE_SKIP_AT_KBPS = 4800;
/** At or above this estimate the HD cap is still reachable; below it only the saver cap helps. */
export const AUTO_DEGRADE_HD_THRESHOLD_KBPS = 2500;
export const AUTO_DEGRADE_HD_TARGET_KBPS = 2500;
export const AUTO_DEGRADE_SAVER_TARGET_KBPS = 1200;

export type AutoDegradeTargetKbps = typeof AUTO_DEGRADE_HD_TARGET_KBPS | typeof AUTO_DEGRADE_SAVER_TARGET_KBPS;

export interface AutoDegradePlan {
	/** Whether the one-shot degrade is spent by this stall. */
	consume: boolean;
	target?: AutoDegradeTargetKbps;
}

/**
 * One-shot bandwidth degrade decision for an "Auto" quality stall.
 * The shot is consumed only when a target is actually applied: an
 * unusable estimate (0/unknown, or too fast to need a drop) leaves it
 * available for a later stall in the same session.
 */
export function planAutoDegrade(input: { used: boolean; maxBitrateSet: boolean; estimateKbps: number }): AutoDegradePlan {
	if (input.used || input.maxBitrateSet) return { consume: false };
	if (input.estimateKbps <= 0 || input.estimateKbps >= AUTO_DEGRADE_SKIP_AT_KBPS) return { consume: false };

	return {
		consume: true,
		target: input.estimateKbps >= AUTO_DEGRADE_HD_THRESHOLD_KBPS ? AUTO_DEGRADE_HD_TARGET_KBPS : AUTO_DEGRADE_SAVER_TARGET_KBPS,
	};
}
