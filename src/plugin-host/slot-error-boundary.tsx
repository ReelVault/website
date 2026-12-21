import { Component, type ReactNode } from "react";

import { m } from "@/paraglide/messages";

interface PluginSlotBoundaryProps {
	pluginId: string;
	/**
	 * Identity of the contribution being rendered (surface params, slot entry,
	 * plugin version). A failure stays sticky for the same identity, but a new
	 * identity clears it so a later surface gets a fresh chance to render.
	 */
	resetKey?: string | undefined;
	children: ReactNode;
}

interface PluginSlotBoundaryState {
	failed: boolean;
	resetKey?: string | undefined;
}

/**
 * Isolates a single plugin slot contribution. Schema surfaces render inside the
 * host React tree, so an uncaught throw would take down the whole route (and
 * every sibling contribution). Custom elements already fail in isolation; this
 * closes the same gap for host-rendered surfaces.
 */
export class PluginSlotBoundary extends Component<PluginSlotBoundaryProps, PluginSlotBoundaryState> {
	override state: PluginSlotBoundaryState = { failed: false, resetKey: undefined };

	static getDerivedStateFromProps(props: PluginSlotBoundaryProps, state: PluginSlotBoundaryState): Partial<PluginSlotBoundaryState> | null {
		if (props.resetKey === state.resetKey) return null;

		return { failed: false, resetKey: props.resetKey };
	}

	static getDerivedStateFromError(): Partial<PluginSlotBoundaryState> {
		return { failed: true };
	}

	override componentDidCatch(error: unknown): void {
		console.error(`Plugin slot contribution failed for "${this.props.pluginId}"`, error);
	}

	override render(): ReactNode {
		if (this.state.failed) {
			return (
				<p role="status" className="text-muted-foreground text-xs">
					{m.plugin_slot_error()}
				</p>
			);
		}

		return this.props.children;
	}
}
