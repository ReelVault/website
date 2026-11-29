import type { ScanFindingStatus } from "@reelvault/sdk";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useAdminLibraries, useLibraryScanFindings } from "@/client/hooks/use-libraries";
import { AsyncButton } from "@/components/async-button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { AdminBackLink, AdminPageHeader } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { ScanFindingsList } from "./components/scan-findings-list";

export default function LibraryFindingsPage() {
	const { id } = useParams({ from: "/admin/libraries/$id/findings" });
	const { status } = useSearch({ from: "/admin/libraries/$id/findings" });
	const navigate = useNavigate();
	const { libraries, scanLibrary, scanningIds } = useAdminLibraries();
	const library = libraries.find((lib) => lib.id === id);
	const { data } = useLibraryScanFindings(id, status, true);

	const heading = data ? m.admin_libraries_needs_attention_count({ count: data.counts.active }) : m.admin_libraries_needs_attention();
	usePageTitle(heading);

	const selectStatus = (next: ScanFindingStatus) => {
		detach(navigate({ to: "/admin/libraries/$id/findings", params: { id }, search: { status: next }, replace: true }));
	};

	return (
		<div className="flex flex-col gap-6">
			<AdminBackLink to="/admin/libraries" label={m.admin_libraries_back_to_list()} />

			<AdminPageHeader
				icon={AlertTriangle}
				eyebrow={m.admin_libraries_resource_management()}
				title={m.admin_libraries_needs_attention()}
				count={data ? data.counts.active : undefined}
				description={
					<>
						{library !== undefined && <span className="text-foreground font-semibold">{library.name}</span>}
						<span className="block">{m.admin_libraries_needs_attention_desc()}</span>
					</>
				}
			/>

			<ToggleGroup
				variant="outline"
				size="sm"
				value={[status]}
				onValueChange={(next) => {
					const nextStatus = next[next.length - 1];
					if (nextStatus === "active" || nextStatus === "ignored") selectStatus(nextStatus);
				}}
				className="w-fit"
			>
				<ToggleGroupItem value="active">{m.admin_libraries_needs_attention()}</ToggleGroupItem>
				<ToggleGroupItem value="ignored">{m.admin_libraries_findings_tab_ignored({ count: data?.counts.ignored ?? 0 })}</ToggleGroupItem>
			</ToggleGroup>

			<ScanFindingsList libraryId={id} status={status} />

			{status === "active" && (data?.data.length ?? 0) > 0 && (
				<AsyncButton
					variant="outline"
					size="sm"
					className="gap-2 self-start"
					onClick={() => {
						detach(navigate({ to: "/admin/libraries" }));
						detach(scanLibrary(id));
					}}
					isPending={scanningIds.has(id)}
					pendingLabel={m.admin_libraries_scanning()}
				>
					<RefreshCw className="size-3.5" />
					<span>{m.admin_libraries_scan_library()}</span>
				</AsyncButton>
			)}
		</div>
	);
}
