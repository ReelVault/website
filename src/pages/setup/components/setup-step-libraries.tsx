import { Plus, ScanLine } from "lucide-react";
import { lazy, Suspense, useState } from "react";

import { useAdminLibraries } from "@/client/hooks/use-libraries";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

// The full create-library form (icon picker, paths, trickplay settings) loads
// only when the setup wizard asks to add a library.
const CreateLibraryForm = lazy(async () => {
	const mod = await import("@/pages/admin/libraries/components/create-library-form");

	return { default: mod.CreateLibraryForm };
});

/**
 * First-run step: add one or more media libraries. Reuses the admin create
 * dialog (repeatable) and the admin libraries query, so no library UI is
 * duplicated here. The step is optional — "Next" advances with zero libraries.
 */
export function SetupStepLibraries() {
	const { libraries, hasData, isLoading, error, refetch, scanLibrary, isScanning } = useAdminLibraries();
	const [isCreating, setIsCreating] = useState(false);
	const showError = error !== null && !hasData;

	return (
		<div className="flex flex-col gap-5">
			<div className="flex flex-col gap-1">
				<h2 data-setup-step-heading tabIndex={-1} className="text-lg font-semibold tracking-tight">
					{m.setup_libraries_title()}
				</h2>
				<p className="text-muted-foreground text-sm">{m.setup_libraries_desc()}</p>
			</div>

			{isLoading && <AppLoadingState label={m.setup_libraries_loading()} className="min-h-32" />}

			{!isLoading && showError && (
				<AppErrorState title={m.setup_libraries_failed_to_load()} error={error} onRetry={() => detach(refetch())} />
			)}

			{!(isLoading || showError) && libraries.length === 0 && (
				<AppEmptyState title={m.setup_libraries_empty_title()} description={m.setup_libraries_empty_desc()} className="min-h-32" />
			)}

			{!(isLoading || showError) && libraries.length > 0 && (
				<ul className="flex flex-col gap-2">
					{libraries.map((library) => (
						<li key={library.id} className="border-border bg-muted/20 flex items-center justify-between gap-3 rounded-lg border px-4 py-3">
							<div className="flex min-w-0 flex-col">
								<span className="truncate text-sm font-medium">{library.name}</span>
								<span className="text-muted-foreground text-xs">
									{library.type === "movies" ? m.web_watchlist_stats_movies() : m.web_watchlist_stats_series()}
								</span>
							</div>
							<Button type="button" variant="outline" size="sm" disabled={isScanning} onClick={() => detach(scanLibrary(library.id))}>
								<ScanLine className="size-3.5" />
								{m.setup_libraries_scan()}
							</Button>
						</li>
					))}
				</ul>
			)}

			{isCreating ? (
				<Card padding="compact">
					<Suspense fallback={<div aria-hidden="true" className="h-64" />}>
						<CreateLibraryForm onClose={() => setIsCreating(false)} />
					</Suspense>
				</Card>
			) : (
				<Button type="button" variant="outline" className="self-start" onClick={() => setIsCreating(true)}>
					<Plus className="size-4" />
					{m.setup_libraries_add()}
				</Button>
			)}
		</div>
	);
}
