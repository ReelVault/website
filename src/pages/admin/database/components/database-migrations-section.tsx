import { useDatabaseMigrations } from "@/client/hooks/use-database-migrations";
import { AppErrorState } from "@/components/app-states";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

/** Applied and pending schema migrations. Pending ones run the next time the server starts. */
export function DatabaseMigrationsSection() {
	const { data, isLoading, isError, error, refetch } = useDatabaseMigrations();

	if (isLoading) {
		return (
			<AdminSection title={m.admin_database_migrations_title()}>
				<Skeleton className="h-4 w-48" />
			</AdminSection>
		);
	}

	if (isError && data === undefined) {
		return (
			<AdminSection title={m.admin_database_migrations_title()}>
				<AppErrorState title={m.admin_database_migrations_failed()} error={error} onRetry={() => detach(refetch())} />
			</AdminSection>
		);
	}

	if (!data) return null;

	return (
		<AdminSection title={m.admin_database_migrations_title()}>
			<p className="text-muted-foreground text-sm">{m.admin_database_migrations_summary({ applied: data.applied, total: data.total })}</p>
			{data.pending > 0 && <p className="text-warning text-sm">{m.admin_database_migrations_pending({ pending: data.pending })}</p>}
		</AdminSection>
	);
}
