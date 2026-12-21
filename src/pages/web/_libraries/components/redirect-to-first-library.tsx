import type { LibraryType } from "@reelvault/sdk";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { useLibrariesQuery } from "@/client/hooks/use-libraries";
import { useIsAdmin } from "@/client/hooks/use-viewer";
import { AppEmptyState, AppErrorState, AppLoadingState } from "@/components/app-states";
import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { LIBRARY_DETAIL_ROUTES } from "@/utils/library-kind";

export function RedirectToFirstLibrary({ libraryType }: { libraryType: LibraryType }) {
	const navigate = useNavigate();
	const isAdmin = useIsAdmin();

	const { data, isLoading, isError, error, refetch } = useLibrariesQuery(libraryType);

	useEffect(() => {
		const firstLibraryId = data?.data[0]?.id;
		if (firstLibraryId) {
			detach(navigate({ to: LIBRARY_DETAIL_ROUTES[libraryType], params: { id: firstLibraryId }, replace: true }));
		}
	}, [data, navigate, libraryType]);

	if (isLoading) {
		return <AppLoadingState label={m.web_loading_library()} className="min-h-screen" />;
	}

	if (isError || data === undefined || data.data.length === 0) {
		return (
			<div className="cinema-canvas flex min-h-screen items-center justify-center py-16">
				{isError ? (
					<AppErrorState
						title={m.web_libraries_fetch_failed()}
						description={m.web_check_connection()}
						error={error}
						onRetry={() => {
							detach(refetch());
						}}
					/>
				) : (
					<AppEmptyState
						title={m.web_no_libraries()}
						description={isAdmin ? m.admin_libraries_empty_desc() : m.web_add_library_first()}
						action={
							isAdmin ? (
								<Button nativeButton={false} render={<Link to="/admin/libraries" />}>
									{m.admin_libraries_add_first_library()}
								</Button>
							) : undefined
						}
					/>
				)}
			</div>
		);
	}

	return <AppLoadingState label={m.web_opening_library()} className="min-h-screen" />;
}
