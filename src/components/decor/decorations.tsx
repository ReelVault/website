import type { PluginParticlesDecoration } from "@reelvault/sdk/plugin";
import { useLocation } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, useContext } from "react";

import { getPluginUiFileUrl, usePluginUiManifest } from "@/client/hooks/use-plugin-ui";
import { type ActiveDecoration, DecorAnchor, DecorationsContext, NO_DECORATIONS } from "@/components/decor/decor-anchor";
import { isTvDevice } from "@/utils/tv-device";

/** The decorations of every event the server reports as running. */
function useActiveDecorations(): ActiveDecoration[] {
	const { data } = usePluginUiManifest();
	// The player stays clean, and a TV has no spare frames for ornaments.
	const inPlayer = useLocation({ select: (location) => location.pathname.startsWith("/player") });
	if (inPlayer || isTvDevice()) return NO_DECORATIONS;

	return Object.entries(data?.plugins ?? {}).flatMap(([pluginId, manifest]) =>
		(manifest.seasonalEvents ?? []).flatMap((event) =>
			event.decorations.flatMap((decoration, index) => {
				// A refused asset path (broken or hostile manifest) skips just this decoration.
				const assetUrl = getPluginUiFileUrl(pluginId, decoration.asset);
				if (!assetUrl) return [];

				return [
					{
						key: `${pluginId}:${event.id}:${index}`,
						url: `${assetUrl}?v=${encodeURIComponent(manifest.version)}`,
						decoration,
					},
				];
			}),
		),
	);
}

/** Particle positions come from the index, so a re-render never reshuffles what is already falling. */
function particleStyle(index: number, { size }: PluginParticlesDecoration, url: string): CSSProperties {
	const edge = size * (0.4 + (index % 5) * 0.15);
	const seconds = 9 + ((index * 7) % 11);

	return {
		left: `${(index * 61.8) % 100}%`,
		width: edge,
		height: edge,
		backgroundImage: `url("${url}")`,
		animationDuration: `${seconds}s`,
		animationDelay: `-${(index * 2.3) % seconds}s`,
	};
}

/** Decorations of the whole viewport: its images and falling particles, the latter hidden under reduced motion. */
function PageDecorations() {
	const flakes = useContext(DecorationsContext).flatMap(({ key, url, decoration }) => {
		if (decoration.kind !== "particles") return [];

		return Array.from({ length: decoration.count }, (_, index) => ({
			id: `${key}:${index}`,
			style: particleStyle(index, decoration, url),
		}));
	});

	return (
		<div className="pointer-events-none fixed inset-0 z-(--z-floating) overflow-hidden">
			<DecorAnchor name="page" />
			<div className="motion-reduce:hidden">
				{flakes.map(({ id, style }) => (
					<span key={id} aria-hidden="true" className="seasonal-particle" style={style} />
				))}
			</div>
		</div>
	);
}

export function DecorationsProvider({ children }: { children: ReactNode }) {
	const decorations = useActiveDecorations();

	return (
		<DecorationsContext value={decorations}>
			{children}
			{decorations.length > 0 && <PageDecorations />}
		</DecorationsContext>
	);
}
