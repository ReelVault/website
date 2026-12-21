import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Save } from "lucide-react";
import { useState } from "react";

import { reelvault } from "@/client/client";
import { libraryKeys } from "@/client/utils/query-keys";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

function libraryTypeLabel(type: LibraryWithRelations["type"]): string {
	if (type === "movies") return m.navbar_movies();
	if (type === "tv_shows") return m.navbar_series();

	return m.admin_libraries_type_local_videos();
}

/** The one library order on the server: every client lists libraries in it. */
export function LibraryOrderEditor({ libraries }: { libraries: readonly LibraryWithRelations[] }) {
	const queryClient = useQueryClient();
	const serverIds = libraries.map((library) => library.id);
	const serverKey = serverIds.join(",");
	const [ids, setIds] = useState<string[]>(serverIds);
	const [lastServerKey, setLastServerKey] = useState(serverKey);
	if (serverKey !== lastServerKey) {
		setLastServerKey(serverKey);
		setIds(serverIds);
	}
	const saveOrder = useMutation({
		mutationFn: (libraryIds: string[]) => reelvault.libraries.reorder(libraryIds),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: libraryKeys.all });
		},
		onError: (error) => toastError(m.toast_library_update_error(), error),
	});

	if (libraries.length < 2) return null;

	const byId = new Map(libraries.map((library) => [library.id, library]));
	const ordered = ids.flatMap((id) => {
		const library = byId.get(id);
		return library ? [library] : [];
	});
	const isDirty = ids.join(",") !== serverKey;
	const move = (index: number, direction: -1 | 1) => {
		const next = index + direction;
		const moved = ids[index];
		const swapped = ids[next];
		if (moved === undefined || swapped === undefined) return;
		const reordered = [...ids];
		reordered[index] = swapped;
		reordered[next] = moved;
		setIds(reordered);
	};

	return (
		<AdminSection
			title={m.admin_libraries_global_order_title()}
			actions={
				<AsyncButton
					type="button"
					size="sm"
					disabled={!isDirty}
					isPending={saveOrder.isPending}
					pendingLabel={m.common_saving_dots()}
					onClick={() => saveOrder.mutate(ids)}
				>
					<Save className="size-3.5" aria-hidden="true" />
					{m.common_save_changes()}
				</AsyncButton>
			}
		>
			<ol className="flex flex-col">
				{ordered.map((library, index) => (
					<li key={library.id} className="border-border/60 flex min-h-11 items-center gap-2 border-b px-1 text-sm last:border-0">
						<span className="text-muted-foreground w-6 text-right text-xs tabular-nums">{`${index + 1}.`}</span>
						<span className="min-w-0 flex-1 truncate">{library.name}</span>
						<span className="text-muted-foreground hidden text-xs sm:inline">{libraryTypeLabel(library.type)}</span>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							disabled={index === 0}
							aria-label={m.settings_library_order_move_up({ library: library.name })}
							onClick={() => move(index, -1)}
						>
							<ArrowUp aria-hidden="true" />
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							disabled={index === ordered.length - 1}
							aria-label={m.settings_library_order_move_down({ library: library.name })}
							onClick={() => move(index, 1)}
						>
							<ArrowDown aria-hidden="true" />
						</Button>
					</li>
				))}
			</ol>
			<p className="text-muted-foreground mt-2 text-xs">{m.admin_libraries_global_order_hint()}</p>
		</AdminSection>
	);
}
