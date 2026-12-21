import { Link } from "@tanstack/react-router";
import { ArrowLeft, CirclePlay } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

import { CollectionPosterCollage, type CollectionPosterImage } from "../components/collection-poster-collage";

/** The hero spans the whole window, so its posters must be requested at window width, not card width (up to 2560 px). */
const HERO_POSTER_CSS_WIDTH = 2560;

interface CollectionHeroProps {
	collectionName: string;
	posterImages?: Array<CollectionPosterImage | null | undefined> | null;
	collectionId: string;
	playableMediaFileId?: string;
	firstItemId?: string;
}

export function CollectionHero({ collectionName, posterImages, collectionId, playableMediaFileId, firstItemId }: CollectionHeroProps) {
	let primaryAction: ReactNode = null;
	if (playableMediaFileId) {
		primaryAction = (
			<Button
				nativeButton={false}
				render={
					<Link to="/player/$id" params={{ id: playableMediaFileId }} search={() => ({ collection: true, collectionId })}>
						<CirclePlay className="size-4" aria-hidden="true" /> {m.web_collections_play_all()}
					</Link>
				}
			>
				<CirclePlay className="size-4" aria-hidden="true" /> {m.web_collections_play_all()}
			</Button>
		);
	} else if (firstItemId) {
		primaryAction = (
			<Button nativeButton={false} render={<Link to="/details/$id" params={{ id: firstItemId }} />}>
				{m.web_collections_open_first()}
			</Button>
		);
	}

	return (
		<section className="border-border relative min-h-[46svh] border-b lg:min-h-[56vh]">
			<div className="bg-card absolute inset-0 overflow-hidden">
				<CollectionPosterCollage posterImages={posterImages} cssWidth={HERO_POSTER_CSS_WIDTH} className="grayscale" />
				<div className="from-background via-background/65 to-background/10 absolute inset-0 bg-linear-to-t" />
				<div className="from-background via-background/40 absolute inset-0 bg-linear-to-r to-transparent" />
			</div>
			<div className="cinema-canvas relative flex min-h-[46svh] flex-col justify-end py-10 lg:min-h-[56vh] lg:py-16">
				<div className="max-w-3xl">
					<h1 className="cinema-title max-w-4xl">{collectionName}</h1>
					<div className="mt-8 flex flex-wrap gap-3">
						{primaryAction}
						<Button variant="outline" nativeButton={false} render={<Link to="/collections" />}>
							<ArrowLeft className="size-4" aria-hidden="true" /> {m.web_collections_all_collections()}
						</Button>
					</div>
				</div>
			</div>
		</section>
	);
}
