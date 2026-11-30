import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, RotateCcw, Save } from "lucide-react";
import { useState } from "react";
import { useAdminSettings } from "@/client/hooks/use-admin-settings";
import { libraryKeys } from "@/client/utils/query-keys";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

const SETTING_KEY = "catalog.libraryOrder";

function libraryTypeLabel(type: LibraryWithRelations["type"]): string {
	if (type === "movies") return m.navbar_movies();
	if (type === "tv_shows") return m.navbar_series();

	return m.admin_libraries_type_local_videos();
}

/** Server-wide default order; per-profile order in settings can still override it. */
export function LibraryOrderEditor({ libraries }: { libraries: readonly LibraryWithRelations[] }) {
	const queryClient = useQueryClient();
	const { settings, isLoading, updateSettings, isUpdating } = useAdminSettings();
	const stored: unknown = settings?.system.find((item) => item.key === SETTING_KEY)?.value;
	const storedIds = typeof stored === "string" ? stored.split(",").filter(Boolean) : [];
	const [ids, setIds] = useState<string[]>(storedIds);
	const [lastStored, setLastStored] = useState(storedIds);
	if (storedIds.join(",") !== lastStored.join(",")) {
		setLastStored(storedIds);
		setIds(storedIds);
	}

	if (libraries.length < 2) return null;

	const positions = new Map(ids.map((id, index) => [id, index]));
	const ordered = toSorted(libraries, (left, right) => {
		const leftPosition = positions.get(left.id) ?? Number.MAX_SAFE_INTEGER;
		const rightPosition = positions.get(right.id) ?? Number.MAX_SAFE_INTEGER;

		return leftPosition - rightPosition;
	});
	const move = (id: string, direction: -1 | 1) => {
		const current = ordered.map((library) => library.id);
		const index = current.indexOf(id);
		const next = index + direction;
		if (index < 0 || next < 0 || next >= current.length) return;
		const currentId = current[index];
		const nextId = current[next];
		if (currentId === undefined || nextId === undefined) return;
		current[index] = nextId;
		current[next] = currentId;
		setIds(current);
	};
	const save = async () => {
		await updateSettings({ [SETTING_KEY]: ordered.map((library) => library.id).join(",") });
		await queryClient.invalidateQueries({ queryKey: libraryKeys.all });
	};
	const reset = async () => {
		await updateSettings({ [SETTING_KEY]: "" });
		await queryClient.invalidateQueries({ queryKey: libraryKeys.all });
	};

	return (
		<AdminSection
			title={m.admin_libraries_global_order_title()}
			description={m.admin_libraries_global_order_desc()}
			actions={
				<>
					<Button type="button" variant="ghost" size="sm" onClick={() => detach(reset())} disabled={isUpdating || storedIds.length === 0}>
						<RotateCcw className="size-3.5" aria-hidden="true" />
						{m.admin_libraries_global_order_reset()}
					</Button>
					<AsyncButton type="button" size="sm" isPending={isUpdating} pendingLabel={m.common_saving_dots()} onClick={() => detach(save())}>
						<Save className="size-3.5" aria-hidden="true" />
						{m.common_save_changes()}
					</AsyncButton>
				</>
			}
		>
			{isLoading ? (
				<p className="text-muted-foreground text-sm">{m.admin_libraries_loading_order()}</p>
			) : (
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
								onClick={() => move(library.id, -1)}
							>
								<ArrowUp aria-hidden="true" />
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								disabled={index === ordered.length - 1}
								aria-label={m.settings_library_order_move_down({ library: library.name })}
								onClick={() => move(library.id, 1)}
							>
								<ArrowDown aria-hidden="true" />
							</Button>
						</li>
					))}
				</ol>
			)}
			<p className="text-muted-foreground mt-2 text-xs">{m.admin_libraries_global_order_hint()}</p>
		</AdminSection>
	);
}
