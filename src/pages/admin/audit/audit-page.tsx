import { useNavigate, useSearch } from "@tanstack/react-router";
import { Download, History, RefreshCw } from "lucide-react";
import { type ReactNode, Suspense } from "react";

import { reelvault } from "@/client/client";
import { type AdminAuditAction, useAdminAudit, useAdminAuditOptions } from "@/client/hooks/use-admin-audit";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { SimplePagination } from "@/components/simple-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useDebouncedSearchParam } from "@/hooks/use-debounced-search-param";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import type { AdminAuditSearch } from "@/routes/admin/audit";
import { toIsoDateTime } from "@/utils/date-utils";
import { downloadResponse } from "@/utils/download-response";

import { auditResourceTypeLabel } from "./audit-entry-label";
import { AuditActorSummary } from "./components/audit-actor-summary";
import { AuditEntryRow } from "./components/audit-entry-row";

const SKELETON_KEYS = ["one", "two", "three", "four", "five", "six"] as const;

const ACTIONS: Array<{ value: AdminAuditAction; label: string }> = [
	{ value: "all", label: m.common_all() },
	{ value: "create", label: m.admin_audit_creations() },
	{ value: "update", label: m.admin_audit_edits() },
	{ value: "delete", label: m.admin_audit_deletions() },
];

type AuditEntry = ReturnType<typeof useAdminAudit>["entries"][number];
type AuditOptions = ReturnType<typeof useAdminAuditOptions>["data"];

function resolveAuditAction(value: string[]): AdminAuditAction | undefined {
	const next = value[0];
	if (!next) return undefined;

	return ACTIONS.find((item) => item.value === next)?.value;
}

function AuditHeaderActions({
	isFetching,
	onExport,
	onRefetch,
}: {
	isFetching: boolean;
	onExport: (format: "csv" | "jsonl") => void;
	onRefetch: () => void;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button variant="outline" size="sm" onClick={() => onExport("csv")}>
				<Download className="size-4" />
				{m.admin_audit_export_csv()}
			</Button>
			<Button variant="outline" size="sm" onClick={() => onExport("jsonl")}>
				<Download className="size-4" />
				{m.admin_audit_export_jsonl()}
			</Button>
			<Button variant="outline" size="sm" disabled={isFetching} onClick={onRefetch}>
				<RefreshCw className={isFetching ? "size-4 animate-spin" : "size-4"} />
				{m.common_refresh()}
			</Button>
		</div>
	);
}

function AuditFilters({
	query,
	action,
	resourceType,
	resourceTypes,
	actorUserId,
	actors,
	ipAddress,
	requestId,
	from,
	to,
	onPatch,
	onQueryChange,
	onIpAddressChange,
	onRequestIdChange,
}: {
	query: string;
	action: string;
	resourceType: string;
	resourceTypes: string[];
	actorUserId: string;
	actors: NonNullable<AuditOptions>["actors"];
	ipAddress: string;
	requestId: string;
	from: string;
	to: string;
	onPatch: (patch: Partial<AdminAuditSearch>) => void;
	/** Text filters are local state; the URL write is debounced by the page. */
	onQueryChange: (value: string) => void;
	onIpAddressChange: (value: string) => void;
	onRequestIdChange: (value: string) => void;
}) {
	const handleActionChange = (value: string[]) => {
		const next = resolveAuditAction(value);
		if (!next) return;

		onPatch({ action: next === "all" ? undefined : next, page: undefined });
	};

	return (
		<div className="flex flex-col gap-3">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<Select
					value={resourceType}
					onValueChange={(value) => onPatch({ resourceType: value == null || value === "" ? undefined : value, page: undefined })}
				>
					<SelectTrigger className="w-full sm:max-w-sm" aria-label={m.admin_audit_filter_resource_type()}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							<SelectItem value="">{m.admin_audit_any_resource_type()}</SelectItem>
							{resourceTypes.map((type) => (
								<SelectItem key={type} value={type}>
									{auditResourceTypeLabel(type)}
								</SelectItem>
							))}
						</SelectGroup>
					</SelectContent>
				</Select>
				<ToggleGroup
					multiple={false}
					value={[action]}
					onValueChange={handleActionChange}
					aria-label={m.admin_audit_filter_action()}
					variant="outline"
					size="sm"
					className="flex-wrap"
				>
					{ACTIONS.map((item) => (
						<ToggleGroupItem key={item.value} value={item.value}>
							{item.label}
						</ToggleGroupItem>
					))}
				</ToggleGroup>
			</div>

			<div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
				<Input
					value={query}
					aria-label={m.admin_audit_filter_query()}
					placeholder={m.admin_audit_filter_query()}
					onChange={(event) => onQueryChange(event.target.value)}
				/>
				<Select
					value={actorUserId}
					onValueChange={(value) => onPatch({ actorUserId: value == null || value === "" ? undefined : value, page: undefined })}
				>
					<SelectTrigger className="w-full" aria-label={m.admin_audit_filter_actor()}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							<SelectItem value="">{m.admin_audit_any_actor()}</SelectItem>
							{actors.map((actor) => (
								<SelectItem key={actor.actorUserId} value={actor.actorUserId}>
									{actor.name ?? actor.actorUserId}
								</SelectItem>
							))}
						</SelectGroup>
					</SelectContent>
				</Select>
				<Input
					value={ipAddress}
					aria-label={m.admin_audit_filter_ip()}
					placeholder={m.admin_audit_filter_ip()}
					onChange={(event) => onIpAddressChange(event.target.value)}
				/>
				<Input
					value={requestId}
					aria-label={m.admin_audit_filter_request()}
					placeholder={m.admin_audit_filter_request()}
					onChange={(event) => onRequestIdChange(event.target.value)}
				/>
				<Input
					type="datetime-local"
					value={from}
					aria-label={m.admin_audit_filter_from()}
					onChange={(event) => {
						onPatch({ from: event.target.value || undefined, page: undefined });
					}}
				/>
				<Input
					type="datetime-local"
					value={to}
					aria-label={m.admin_audit_filter_to()}
					onChange={(event) => {
						onPatch({ to: event.target.value || undefined, page: undefined });
					}}
				/>
			</div>
		</div>
	);
}

function AuditEntries({
	isLoading,
	error,
	hasData,
	entries,
	hasActiveFilters,
	onRetry,
}: {
	isLoading: boolean;
	error: Error | null;
	hasData: boolean;
	entries: AuditEntry[];
	hasActiveFilters: boolean;
	onRetry: () => void;
}) {
	let auditContent: ReactNode;
	if (isLoading) {
		auditContent = (
			<div className="flex flex-col gap-1 p-4">
				{SKELETON_KEYS.map((key) => (
					<Skeleton key={key} className="h-14 w-full" />
				))}
			</div>
		);
	} else if (error && !hasData) {
		auditContent = <AppErrorState title={m.admin_audit_failed_to_fetch()} error={error} onRetry={onRetry} />;
	} else if (entries.length === 0) {
		auditContent = (
			<AppEmptyState
				icon={History}
				title={m.admin_audit_no_entries()}
				description={hasActiveFilters ? m.admin_audit_no_changes_for_filters() : m.admin_audit_no_entries_desc()}
			/>
		);
	} else {
		auditContent = (
			<div className="divide-border divide-y">
				{entries.map((entry) => (
					<AuditEntryRow key={entry.id} entry={entry} />
				))}
			</div>
		);
	}

	return auditContent;
}

function hasActiveAuditFilters(filters: {
	action: string;
	resourceType: string;
	actorUserId: string;
	ipAddress: string;
	requestId: string;
	query: string;
	from: string;
	to: string;
}): boolean {
	return (
		filters.action !== "all" ||
		filters.resourceType !== "" ||
		filters.actorUserId !== "" ||
		filters.ipAddress !== "" ||
		filters.requestId !== "" ||
		filters.query !== "" ||
		filters.from !== "" ||
		filters.to !== ""
	);
}

function AdminAuditContent() {
	const search = useSearch({ from: "/admin/audit" });
	const navigate = useNavigate({ from: "/admin/audit" });

	const action = search.action ?? "all";
	const resourceType = search.resourceType ?? "";
	const actorUserId = search.actorUserId ?? "";
	const urlIpAddress = search.ipAddress ?? "";
	const urlRequestId = search.requestId ?? "";
	const urlQuery = search.q ?? "";
	const from = search.from ?? "";
	const to = search.to ?? "";
	const page = search.page ?? 1;

	const patchSearch = (patch: Partial<AdminAuditSearch>) => {
		detach(navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true }));
	};

	// The three text filters own their input locally; the URL (and therefore
	// the fetch) follows the debounced copy, so typing runs one router
	// transaction per settled burst instead of one per keystroke. Discrete
	// controls keep immediate navigate. External URL changes (Back/forward,
	// palette jump) resync the local text. Fields resync independently — an
	// external ?q= change must not flush a still-typing ipAddress input
	// early — hence one hook instance per field.
	const { inputValue: inputQuery, setInputValue: setInputQuery } = useDebouncedSearchParam({
		debouncedUrlWrite: true,
		delay: 400,
		onChange: (next) => detach(navigate({ search: (prev) => ({ ...prev, q: next, page: undefined }), replace: true })),
		value: urlQuery,
	});
	const { inputValue: inputIpAddress, setInputValue: setInputIpAddress } = useDebouncedSearchParam({
		debouncedUrlWrite: true,
		delay: 400,
		onChange: (next) => detach(navigate({ search: (prev) => ({ ...prev, ipAddress: next, page: undefined }), replace: true })),
		value: urlIpAddress,
	});
	const { inputValue: inputRequestId, setInputValue: setInputRequestId } = useDebouncedSearchParam({
		debouncedUrlWrite: true,
		delay: 400,
		onChange: (next) => detach(navigate({ search: (prev) => ({ ...prev, requestId: next, page: undefined }), replace: true })),
		value: urlRequestId,
	});

	const { data: options } = useAdminAuditOptions();
	const resourceTypes = options?.resourceTypes ?? [];
	const actors = options?.actors ?? [];
	const { entries, total, totalPages, hasData, isLoading, isFetching, error, refetch } = useAdminAudit({
		action,
		resourceType,
		actorUserId,
		ipAddress: urlIpAddress,
		requestId: urlRequestId,
		q: urlQuery,
		from: toIsoDateTime(from),
		to: toIsoDateTime(to),
		page,
		limit: 25,
	});

	/**
	 * Opens the export for the current filters. Text filters export the visible
	 * input values, so typed-but-not-yet-settled text is included.
	 */
	const handleExport = (format: "csv" | "jsonl") => {
		const fromIso = toIsoDateTime(from);
		const toIso = toIsoDateTime(to);
		detach(
			downloadResponse(
				reelvault.admin.logs.exportAudit({
					...(action === "all" ? {} : { action }),
					...(resourceType ? { resourceType } : {}),
					...(actorUserId ? { actorUserId } : {}),
					...(inputIpAddress ? { ipAddress: inputIpAddress } : {}),
					...(inputRequestId ? { requestId: inputRequestId } : {}),
					...(inputQuery ? { q: inputQuery } : {}),
					...(fromIso ? { from: fromIso } : {}),
					...(toIso ? { to: toIso } : {}),
					format,
				}),
				{ fallbackFilename: format === "csv" ? "audit-export.csv" : "audit-export.jsonl" },
			),
		);
	};

	const setPage = (next: number) => {
		patchSearch({ page: next > 1 ? next : undefined });
	};

	const handleRefetch = () => {
		detach(refetch());
	};

	const hasActiveFilters = hasActiveAuditFilters({
		action,
		resourceType,
		actorUserId,
		ipAddress: urlIpAddress,
		requestId: urlRequestId,
		query: urlQuery,
		from,
		to,
	});

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				title={m.admin_audit_admin_audit()}
				actions={<AuditHeaderActions isFetching={isFetching} onExport={handleExport} onRefetch={handleRefetch} />}
			/>

			<AuditFilters
				query={inputQuery}
				action={action}
				resourceType={resourceType}
				resourceTypes={resourceTypes}
				actorUserId={actorUserId}
				actors={actors}
				ipAddress={inputIpAddress}
				requestId={inputRequestId}
				from={from}
				to={to}
				onPatch={patchSearch}
				onQueryChange={setInputQuery}
				onIpAddressChange={setInputIpAddress}
				onRequestIdChange={setInputRequestId}
			/>

			<AuditActorSummary
				filters={{
					action,
					resourceType,
					actorUserId,
					ipAddress: urlIpAddress,
					requestId: urlRequestId,
					q: urlQuery,
					from: toIsoDateTime(from),
					to: toIsoDateTime(to),
				}}
			/>

			<AdminSection
				title={m.admin_audit_entries_section()}
				badge={
					<Badge variant="secondary" font="mono" size="count">
						{total}
					</Badge>
				}
				contentClassName="p-0"
			>
				<AuditEntries
					isLoading={isLoading}
					error={error}
					hasData={hasData}
					entries={entries}
					hasActiveFilters={hasActiveFilters}
					onRetry={handleRefetch}
				/>
				<div className="border-border border-t p-3">
					<SimplePagination variant="admin" currentPage={page} totalPages={totalPages} isLoading={isLoading} onPageChange={setPage} />
				</div>
			</AdminSection>
		</div>
	);
}

function AuditSkeleton() {
	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-2">
				<Skeleton className="h-4 w-48" />
				<Skeleton className="h-8 w-72" />
			</div>
			<Skeleton className="h-9 w-full" />
			<Skeleton className="h-96 w-full" />
		</div>
	);
}

export default function AdminAuditPage() {
	return (
		<Suspense fallback={<AuditSkeleton />}>
			<AdminAuditContent />
		</Suspense>
	);
}
