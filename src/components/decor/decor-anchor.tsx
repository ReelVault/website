import type { PluginDecoration, PluginDecorationAnchor, PluginImageDecoration } from "@reelvault/sdk/plugin";
import { type CSSProperties, createContext, useContext } from "react";

/**
 * The markup side of seasonal decorations. It reads only the context, so a component that marks a place
 * does not pull the plugin data layer in with it.
 */
export interface ActiveDecoration<T extends PluginDecoration = PluginDecoration> {
	key: string;
	url: string;
	decoration: T;
}

export const NO_DECORATIONS: ActiveDecoration[] = [];

export const DecorationsContext = createContext<ActiveDecoration[]>(NO_DECORATIONS);

/** Position of an image on its anchor: the placement's edges, then the plugin's shift. */
function imageStyle({ placement, width, height, offsetX = 0, offsetY = 0, repeat }: PluginImageDecoration, url: string): CSSProperties {
	const [vertical, horizontal] = placement.split("-");
	const style: CSSProperties = {
		height,
		backgroundImage: `url("${url}")`,
		backgroundSize: `${width}px ${height}px`,
		backgroundRepeat: repeat ? "repeat-x" : "no-repeat",
		translate: `${offsetX}px ${offsetY}px`,
		[vertical === "bottom" ? "bottom" : "top"]: 0,
	};

	if (repeat) return { ...style, left: 0, right: 0 };

	if (horizontal === "start") return { ...style, width, left: 0 };

	if (horizontal === "end") return { ...style, width, right: 0 };

	return { ...style, width, left: 0, right: 0, marginInline: "auto" };
}

/**
 * A place of the UI that seasonal events may decorate. Put it inside a positioned element; it renders
 * nothing while no event targets it.
 */
export function DecorAnchor({ name }: { name: PluginDecorationAnchor }) {
	return useContext(DecorationsContext).flatMap(({ key, url, decoration }) => {
		if (decoration.kind !== "image" || decoration.anchor !== name) return [];

		return (
			<span
				key={key}
				data-decor={name}
				aria-hidden="true"
				className="pointer-events-none absolute z-20"
				style={imageStyle(decoration, url)}
			/>
		);
	});
}
