import type { AddTitleHistoryEntry, SeasonWithEpisodes } from "@reelvault/sdk";
import { startTransition, useState } from "react";
import { useAddTitleHistory } from "@/client/hooks/use-title-history";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { m } from "@/paraglide/messages";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Local calendar day, the shape `<input type="date">` produces and the server accepts. */
function todayDateOnly(): string {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");

	return `${now.getFullYear()}-${month}-${day}`;
}

/** Rejects malformed and impossible dates, and anything in the future, before a request is sent. */
function isValidViewingDate(value: string): boolean {
	if (!DATE_ONLY_PATTERN.test(value)) return false;

	const [yearText, monthText, dayText] = value.split("-");
	if (!(yearText && monthText && dayText)) return false;

	const year = Number(yearText);
	const month = Number(monthText);
	const day = Number(dayText);
	const date = new Date(year, month - 1, day);
	const isRealDay = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;

	return isRealDay && value <= todayDateOnly();
}

function episodeLabel(season: SeasonWithEpisodes, episode: SeasonWithEpisodes["episodes"][number]): string {
	const number = m.user_history_season_episode({ season: season.seasonNumber, episode: episode.episodeNumber });

	return episode.title ? `${number} · ${episode.title}` : number;
}

export function DetailsAddViewingDialog({
	metadataId,
	seasons,
	open,
	onOpenChange,
}: {
	metadataId: string;
	seasons: SeasonWithEpisodes[];
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const [date, setDate] = useState(todayDateOnly);
	const [episodeId, setEpisodeId] = useState("");
	const [invalidDate, setInvalidDate] = useState(false);
	const addViewing = useAddTitleHistory(metadataId);

	const submit = (): void => {
		if (!isValidViewingDate(date)) {
			setInvalidDate(true);

			return;
		}
		setInvalidDate(false);

		const body: AddTitleHistoryEntry = { watchedAt: date };
		if (episodeId) body.episodeId = episodeId;

		startTransition(async () => {
			try {
				await addViewing.mutateAsync(body);
				onOpenChange(false);
			} catch {
				// Toast handled by the mutation hook.
			}
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{m.web_title_history_add_title()}</DialogTitle>
					<DialogDescription>{m.web_title_history_add_description()}</DialogDescription>
				</DialogHeader>

				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						event.preventDefault();
						submit();
					}}
				>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="title-history-date">{m.web_title_history_date()}</Label>
						<Input
							id="title-history-date"
							name="watchedAt"
							type="date"
							max={todayDateOnly()}
							value={date}
							aria-invalid={invalidDate}
							aria-describedby={invalidDate ? "title-history-date-error" : undefined}
							onChange={(event) => {
								setDate(event.target.value);
								setInvalidDate(false);
							}}
						/>
						{invalidDate && (
							<p id="title-history-date-error" role="alert" className="text-destructive text-sm">
								{m.web_title_history_invalid_date()}
							</p>
						)}
					</div>

					{seasons.length > 0 && (
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="title-history-episode">{m.web_title_history_episode()}</Label>
							<Select value={episodeId} onValueChange={(value) => setEpisodeId(value ?? "")}>
								<SelectTrigger id="title-history-episode">
									<SelectValue placeholder={m.web_title_history_whole_title()} />
								</SelectTrigger>
								<SelectContent>
									{seasons.flatMap((season) =>
										season.episodes.map((episode) => (
											<SelectItem key={episode.id} value={episode.id}>
												{episodeLabel(season, episode)}
											</SelectItem>
										)),
									)}
								</SelectContent>
							</Select>
						</div>
					)}

					<DialogFooter>
						<Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
							{m.common_cancel()}
						</Button>
						<Button type="submit" disabled={addViewing.isPending}>
							{m.web_title_history_add()}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
