import type { RandomPick } from "@reelvault/sdk/client";
import { useNavigate } from "@tanstack/react-router";
import { Shuffle } from "lucide-react";

import { resolveApiAssetUrl } from "@/client/client";
import { useDiscoverCardTarget } from "@/client/hooks/use-discover-card-target";
import { type RandomPickRequest, useRandomPick } from "@/client/hooks/use-random-pick";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { detach } from "@/lib/detach";
import { cardEpisodeLabel } from "@/pages/web/upcoming/utils/upcoming-calendar";
import { m } from "@/paraglide/messages";
import { isNoCandidatesError } from "@/utils/random-pick-error";

function reasonLabel(pick: RandomPick): string {
	return pick.reason === "unwatched" ? m.web_random_reason_unwatched() : m.web_random_reason_random();
}

function PickPreview({ pick }: { pick: RandomPick }) {
	const poster = resolveApiAssetUrl(pick.imagePath);
	const title = pick.title;
	const episodeLabel = cardEpisodeLabel(pick);

	return (
		<div className="flex items-start gap-4">
			{poster ? (
				<img src={poster} alt="" className="bg-muted h-40 w-28 shrink-0 rounded-lg object-cover" />
			) : (
				<div className="bg-muted h-40 w-28 shrink-0 rounded-lg" aria-hidden="true" />
			)}
			<div className="flex min-w-0 flex-col gap-2">
				<h3 className="text-foreground text-lg font-semibold">{title}</h3>
				<p className="text-muted-foreground text-sm">{pick.subtitle ?? ""}</p>
				<p className="text-muted-foreground flex flex-wrap gap-2 text-sm">
					<span>{pick.type === "movie" ? m.web_upcoming_movie_label() : m.web_upcoming_type_episode()}</span>
					{episodeLabel && <span>{episodeLabel}</span>}
					{pick.year !== null && <span>{pick.year}</span>}
				</p>
				<p className="text-primary text-sm font-medium">{reasonLabel(pick)}</p>
				<p className="text-muted-foreground text-xs">{m.web_random_source_library()}</p>
			</div>
		</div>
	);
}

function PickFooterActions({
	isPending,
	canOpen,
	canPlay,
	onClose,
	onReroll,
	onOpen,
	onPlay,
}: {
	isPending: boolean;
	canOpen: boolean;
	canPlay: boolean;
	onClose: () => void;
	onReroll: () => void;
	onOpen: () => void;
	onPlay: () => void;
}) {
	return (
		<DialogFooter className="flex-col gap-2 border-t sm:flex-row sm:items-center sm:justify-between">
			<Button type="button" variant="ghost" onClick={onClose} className="w-full sm:w-auto">
				{m.web_random_cancel()}
			</Button>
			<div className="flex w-full flex-wrap justify-stretch gap-2 sm:w-auto sm:justify-end">
				<Button type="button" variant="outline" onClick={onReroll} disabled={isPending} className="flex-1 sm:flex-none">
					<Shuffle aria-hidden="true" />
					{m.web_random_reroll()}
				</Button>
				<Button type="button" variant="outline" onClick={onOpen} disabled={!canOpen} className="flex-1 sm:flex-none">
					{m.web_random_open()}
				</Button>
				<Button type="button" onClick={onPlay} disabled={!canPlay} className="w-full sm:w-auto">
					{m.web_random_play()}
				</Button>
			</div>
		</DialogFooter>
	);
}

/** Shows the server's pick and waits for confirmation before any navigation. */
export function RandomPickDialog({ request, onClose }: { request: RandomPickRequest; onClose: () => void }) {
	const { data: pick, error, isPending, reroll } = useRandomPick(request);
	const navigate = useNavigate();
	const target = useDiscoverCardTarget(pick);
	const noCandidates = isNoCandidatesError(error);
	const failed = error !== null && !noCandidates;

	const play = () => {
		if (!target.playableId) return;
		onClose();
		detach(navigate({ to: "/player/$id", params: { id: target.playableId } }));
	};

	const open = () => {
		if (pick === undefined) return;
		onClose();
		if (target.detailsId !== undefined) {
			detach(navigate({ to: "/details/$id", params: { id: target.detailsId } }));
		} else {
			detach(navigate({ to: "/search", search: { q: pick.subtitle ?? pick.title } }));
		}
	};

	return (
		<Dialog
			open
			onOpenChange={(next) => {
				if (!next) onClose();
			}}
		>
			<DialogContent size="lg" className="max-h-[90svh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{m.web_random_dialog_title()}</DialogTitle>
					<DialogDescription>{m.web_random_dialog_description()}</DialogDescription>
				</DialogHeader>

				{pick && <PickPreview pick={pick} />}

				{isPending && <p className="text-muted-foreground py-8 text-center text-sm">{m.web_random_resolving()}</p>}

				{noCandidates && (
					<p role="status" className="text-muted-foreground py-4 text-sm">
						{m.web_random_no_candidates()}
					</p>
				)}

				{!(noCandidates || isPending || pick) && failed && (
					<p role="alert" className="text-destructive py-4 text-sm">
						{m.web_random_failed()}
					</p>
				)}

				<PickFooterActions
					isPending={isPending}
					canOpen={pick !== undefined}
					canPlay={target.playableId !== undefined && !target.isLoading}
					onClose={onClose}
					onReroll={() => reroll()}
					onOpen={open}
					onPlay={play}
				/>
			</DialogContent>
		</Dialog>
	);
}
