import { MAX_PLAYLISTS_PER_PROFILE } from "@reelvault/sdk/common/playlists.constants";
import { ListMusic, Plus } from "lucide-react";
import { useState } from "react";

import { usePlaylists } from "@/client/hooks/use-playlists";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { PageHeader } from "@/components/page-header";
import { PlaylistNameDialog } from "@/components/playlist-name-dialog";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { PlaylistListCard } from "./components/playlist-list-card";

export default function PlaylistsPage() {
	usePageTitle(m.navbar_playlists());
	const { playlists, data, isPending, isError, error, refetch } = usePlaylists();
	const [createOpen, setCreateOpen] = useState(false);
	const isAtLimit = playlists.length >= MAX_PLAYLISTS_PER_PROFILE;
	const failed = isError && data === undefined;

	return (
		<div className="cinema-page">
			<PageHeader
				title={m.web_playlists_heading()}
				description={m.web_playlists_description()}
				actions={
					<Button type="button" variant="outline" disabled={isAtLimit || isPending} onClick={() => setCreateOpen(true)}>
						<Plus aria-hidden="true" />
						{m.web_playlists_new()}
					</Button>
				}
			/>

			<main id="main-content" tabIndex={-1} className="cinema-canvas py-10">
				{isPending && <AppLoadingState />}

				{failed && (
					<AppErrorState
						title={m.web_playlists_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => detach(refetch())}
						className="max-w-xl"
					/>
				)}

				{!(isPending || failed) && playlists.length === 0 && (
					<AppEmptyState
						icon={ListMusic}
						title={m.web_playlists_empty_heading()}
						description={m.web_playlists_empty_description()}
						action={
							<Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>
								{m.web_playlists_new()}
							</Button>
						}
						className="mx-auto max-w-xl"
					/>
				)}

				{data !== undefined && playlists.length > 0 && (
					<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
						{playlists.map((playlist) => (
							<PlaylistListCard key={playlist.id} playlist={playlist} />
						))}
					</div>
				)}
			</main>

			<PlaylistNameDialog open={createOpen} onOpenChange={setCreateOpen} />
		</div>
	);
}
