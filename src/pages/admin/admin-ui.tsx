import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowLeft } from "lucide-react";
import { type ComponentType, type ReactNode, useEffect, useRef } from "react";

import { AppLoadingState } from "@/components/app-states";
import { PageHeader } from "@/components/page-header";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { m } from "@/paraglide/messages";

/** Detail pages and their sub-flows may return to any admin list or parent detail. */
const ADMIN_BACK_LINK_ROUTES = [
	"/admin/analytics",
	"/admin/api-keys",
	"/admin/audit",
	"/admin/collections",
	"/admin/companies",
	"/admin/curation",
	"/admin/dashboard",
	"/admin/database",
	"/admin/downloads",
	"/admin/genres",
	"/admin/keywords",
	"/admin/libraries",
	"/admin/logs",
	"/admin/markers",
	"/admin/media",
	"/admin/media/$id",
	"/admin/metadata",
	"/admin/metadata/$id",
	"/admin/people",
	"/admin/plugins",
	"/admin/providers",
	"/admin/resources",
	"/admin/settings",
	"/admin/subtitles",
	"/admin/trickplay",
	"/admin/updates",
	"/admin/users",
	"/admin/users/$id",
	"/admin/worker",
] as const;

type AdminBackRoute = (typeof ADMIN_BACK_LINK_ROUTES)[number];

/** Shared back-navigation affordance for admin detail pages, rendered above the page header. */
export function AdminBackLink({ to, label, params }: { to: AdminBackRoute; label: string; params?: Record<string, string> }) {
	return (
		<Button tone="muted" variant="ghost" size="sm" className="w-fit" nativeButton={false} render={<Link to={to} params={params} />}>
			<ArrowLeft className="size-3.5" />
			<span>{label}</span>
		</Button>
	);
}

/**
 * Admin page title row: the page's h1, an optional description and the page's actions on the right. Wide controls
 * (filters, toolbars) go in `children`, which sit full width under the title so they align with it.
 */
export function AdminPageHeader({
	title,
	description,
	actions,
	children,
}: {
	title: string;
	description?: string;
	actions?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<PageHeader title={title} description={description} actions={actions} size="compact" contained={false} className="pb-0">
			{children}
		</PageHeader>
	);
}

export function AdminSection({
	title,
	description,
	badge,
	actions,
	children,
	className,
	contentClassName,
}: {
	title?: string;
	description?: string;
	badge?: ReactNode;
	actions?: ReactNode;
	children: ReactNode;
	className?: string;
	contentClassName?: string;
}) {
	return (
		<Card variant="subtle" className={className}>
			{(title !== undefined || description !== undefined || actions !== undefined || badge !== undefined) && (
				<CardHeader size="section" className="flex flex-col gap-3 border-b sm:flex-row sm:items-start sm:justify-between">
					<div className="flex flex-col gap-1">
						<div className="flex items-center gap-2.5">
							{title !== undefined && <CardTitle>{title}</CardTitle>}
							{badge}
						</div>
						{description !== undefined && <CardDescription leading="relaxed">{description}</CardDescription>}
					</div>
					{actions !== undefined && <div className="flex flex-row flex-wrap items-center gap-2">{actions}</div>}
				</CardHeader>
			)}
			<CardContent size="spacious" className={contentClassName}>
				{children}
			</CardContent>
		</Card>
	);
}

/** A titled card for one group of fields in an admin form. */
export function AdminFormSection({
	title,
	description,
	icon: Icon,
	badge,
	actions,
	children,
	className,
	contentClassName,
}: {
	title: string;
	description?: string;
	icon?: ComponentType<{ className?: string }>;
	badge?: ReactNode;
	actions?: ReactNode;
	children: ReactNode;
	className?: string;
	contentClassName?: string;
}) {
	return (
		<Card variant="subtle" className={className}>
			<CardHeader size="section" className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div className="flex min-w-0 items-start gap-3">
					{Icon !== undefined && (
						<span className="border-primary/20 bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg border">
							<Icon className="size-4" />
						</span>
					)}
					<div className="flex min-w-0 flex-col gap-1">
						<div className="flex flex-wrap items-center gap-2">
							<CardTitle>{title}</CardTitle>
							{badge}
						</div>
						{description !== undefined && <CardDescription leading="relaxed">{description}</CardDescription>}
					</div>
				</div>
				{actions !== undefined && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
			</CardHeader>
			<CardContent size="spacious" className={cn("flex flex-col gap-4", contentClassName)}>
				{children}
			</CardContent>
		</Card>
	);
}

/** Bottom action bar for long admin forms; stacks with the primary action last on mobile. */
export function AdminStickyActions({ children, className }: { children: ReactNode; className?: string }) {
	return (
		<div
			className={cn(
				"bg-background/95 border-border/70 sticky bottom-0 z-(--z-sticky) -mx-4 flex flex-col-reverse gap-2 border-t px-4 py-3 backdrop-blur sm:-mx-6 sm:flex-row sm:items-center sm:justify-end sm:px-6 lg:-mx-10 lg:px-10 2xl:-mx-16 2xl:px-16",
				className,
			)}
		>
			{children}
		</div>
	);
}

/** Destructive form section: the explanation stays visible next to its single action. */
export function AdminDangerZone({
	title,
	description,
	children,
	className,
}: {
	title: string;
	description: string;
	children?: ReactNode;
	className?: string;
}) {
	return (
		<Card variant="danger" padding="compact" className={cn("gap-3", className)}>
			<div className="flex flex-col gap-1">
				<h2 className="text-destructive text-sm font-semibold">{title}</h2>
				<p className="text-muted-foreground text-sm leading-relaxed">{description}</p>
			</div>
			{children !== undefined && <div className="flex flex-wrap items-center gap-2">{children}</div>}
		</Card>
	);
}

/** Admin filter-bar search: the shared SearchInput with the muted icon and no clear button. */
export function AdminSearch({
	value,
	onChange,
	placeholder,
	className,
}: {
	value: string;
	onChange: (value: string) => void;
	placeholder: string;
	className?: string;
}) {
	return (
		<SearchInput
			value={value}
			onChange={onChange}
			placeholder={placeholder}
			ariaLabel={placeholder}
			tone="muted"
			showClear={false}
			className={cn("w-full sm:max-w-xs", className)}
		/>
	);
}

/** Native checkbox row that selects every row on the current page. */
export function AdminSelectAll({
	checked,
	onChange,
	label,
	indeterminate = false,
	className,
}: {
	checked: boolean;
	onChange: (checked: boolean) => void;
	label: string;
	indeterminate?: boolean;
	className?: string;
}) {
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (inputRef.current !== null) inputRef.current.indeterminate = indeterminate;
	}, [indeterminate]);

	return (
		<label className={cn("flex cursor-pointer items-center gap-2 text-sm", className)}>
			<input
				ref={inputRef}
				type="checkbox"
				className="accent-primary size-4"
				checked={checked}
				onChange={(event) => onChange(event.target.checked)}
			/>
			{label}
		</label>
	);
}

/** Selected-count surface with page actions and a trailing clear action. */
export function AdminSelectionBar({
	countLabel,
	clearLabel,
	onClear,
	showClear = true,
	children,
	className,
}: {
	countLabel: string;
	clearLabel: string;
	onClear: () => void;
	/** Curation keeps the bar visible at zero; most lists only mount it when something is selected. */
	showClear?: boolean;
	children: ReactNode;
	className?: string;
}) {
	return (
		<Card variant="subtle" padding="dense" orientation="horizontal" className={cn("flex-wrap items-center gap-2", className)}>
			<span className="text-sm">{countLabel}</span>
			{children}
			{showClear && (
				<Button size="sm" variant="ghost" onClick={onClear}>
					{clearLabel}
				</Button>
			)}
		</Card>
	);
}

/** Compact label/value tile for dense diagnostic grids; `danger` tints the whole tile. */
export function AdminStatTile({
	label,
	value,
	unit,
	icon,
	mono = false,
	tone = "default",
}: {
	label: string;
	value: ReactNode;
	unit?: string;
	icon?: ReactNode;
	mono?: boolean;
	tone?: "default" | "danger";
}) {
	return (
		<Card variant={tone === "danger" ? "danger" : "subtle"} padding="compact">
			<p className="text-muted-foreground text-sm font-medium">{label}</p>
			<div
				className={cn(
					"mt-1 flex items-center gap-2 tabular-nums",
					tone === "danger" ? "text-destructive text-sm font-semibold" : "text-foreground text-lg font-bold",
					mono && "font-mono",
				)}
			>
				{icon}
				<span>{value}</span>
				{unit !== undefined && <span className="text-muted-foreground text-xs font-medium">{unit}</span>}
			</div>
		</Card>
	);
}

export function AdminStatCard({
	label,
	value,
	icon: Icon,
	description,
	tone = "default",
}: {
	label: string;
	value: ReactNode;
	icon: ComponentType<{ className?: string }>;
	description?: ReactNode;
	tone?: "default" | "success" | "warning" | "destructive" | "muted";
}) {
	const toneClasses = {
		default: {
			iconWrapper: "bg-primary/10 text-primary border-primary/20",
			value: "text-foreground",
		},
		success: {
			iconWrapper: "bg-success/10 text-success border-success/20",
			value: "text-foreground",
		},
		warning: {
			iconWrapper: "bg-warning/10 text-warning border-warning/20",
			value: "text-foreground",
		},
		destructive: {
			iconWrapper: "bg-destructive/10 text-destructive border-destructive/20",
			value: "text-foreground",
		},
		muted: {
			iconWrapper: "bg-muted text-muted-foreground border-border/60",
			value: "text-muted-foreground",
		},
	}[tone];

	return (
		<Card variant="subtle">
			<CardContent size="comfortable" className="flex flex-col gap-3">
				<div className="flex items-center justify-between gap-2">
					<span className="text-muted-foreground text-sm font-semibold">{label}</span>
					<div className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border", toneClasses.iconWrapper)}>
						<Icon className="size-4" />
					</div>
				</div>

				<div className="flex items-baseline justify-between gap-2">
					<div className={cn("text-2xl font-bold tracking-tight tabular-nums sm:text-3xl", toneClasses.value)}>{value}</div>
				</div>

				{description !== undefined && <div className="text-muted-foreground text-sm">{description}</div>}
			</CardContent>
		</Card>
	);
}

export function EditorMessage({ message, onRetry }: { message: string; onRetry?: () => void }) {
	return (
		<Card variant="danger" padding="compact" orientation="horizontal" className="items-center gap-3">
			<span className="flex-1">{message}</span>
			{onRetry !== undefined && (
				<Button type="button" variant="outline" size="sm" onClick={onRetry}>
					{m.common_try_again()}
				</Button>
			)}
		</Card>
	);
}

/** Full-page editor shell: back link, shared header and an optional sticky summary column. */
export function AdminEditorPage({
	backTo,
	backLabel,
	backParams,
	title,
	actions,
	aside,
	children,
}: {
	backTo: AdminBackRoute;
	backLabel: string;
	backParams?: Record<string, string>;
	title: string;
	actions?: ReactNode;
	aside?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="flex flex-col gap-6">
			<AdminBackLink to={backTo} label={backLabel} params={backParams} />
			<AdminPageHeader title={title} actions={actions} />
			<div className={cn("grid min-w-0 gap-6", aside !== undefined && "lg:grid-cols-[minmax(0,1fr)_18rem]")}>
				<div className="flex min-w-0 flex-col gap-6">{children}</div>
				{aside !== undefined && <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">{aside}</aside>}
			</div>
		</div>
	);
}

/**
 * Editor frame shown while the page query loads: the static back link and title
 * paint immediately, with an inert section skeleton and the spinner standing in
 * for the data region. No enabled-looking controls render until the data arrives.
 */
export function AdminEditorLoadingFrame({
	backTo,
	backLabel,
	backParams,
	title,
	label,
}: {
	backTo: AdminBackRoute;
	backLabel: string;
	backParams?: Record<string, string>;
	title: string;
	label: string;
}) {
	return (
		<AdminEditorPage backTo={backTo} backLabel={backLabel} backParams={backParams} title={title}>
			<AdminSection>
				<div aria-hidden="true" className="flex flex-col gap-3">
					<Skeleton className="h-4 w-40" />
					<Skeleton className="h-9 w-full max-w-md" />
					<Skeleton className="h-9 w-full" />
				</div>
				<AppLoadingState label={label} className="min-h-24" />
			</AdminSection>
		</AdminEditorPage>
	);
}

/** Inline, collapsible information panel for content that does not need a modal. */
export function AdminInfoPanel({
	title,
	description,
	children,
	defaultOpen = false,
	className,
}: {
	title: string;
	description?: string;
	children: ReactNode;
	defaultOpen?: boolean;
	className?: string;
}) {
	return (
		<details open={defaultOpen} className={cn("border-border bg-card group rounded-xl border", className)}>
			<summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
				<span className="flex min-w-0 flex-col gap-1">
					<span className="text-foreground text-sm font-semibold">{title}</span>
					{description !== undefined && <span className="text-muted-foreground text-sm leading-relaxed">{description}</span>}
				</span>
				<span className="text-muted-foreground text-xs group-open:hidden" aria-hidden="true">
					{"+"}
				</span>
				<span className="text-muted-foreground hidden text-xs group-open:inline" aria-hidden="true">
					{"−"}
				</span>
			</summary>
			<div className="border-border/70 border-t p-4">{children}</div>
		</details>
	);
}

export interface AdminTabItem<T extends string> {
	value: T;
	label: string;
	icon?: ComponentType<{ className?: string }>;
	badge?: ReactNode;
	disabled?: boolean;
	/** Fired on trigger hover/focus before activation (intent warm; no UI change). */
	onIntent?: () => void;
}

/**
 * Compact segmented tabs shared by admin pages. The pill bar wraps on small
 * screens; callers own the panel content, so the same control works with URL
 * state or local state without a second tab implementation.
 */
export function AdminTabs<T extends string>({
	value,
	onValueChange,
	items,
	ariaLabel,
	className,
}: {
	value: T;
	onValueChange: (value: T) => void;
	items: ReadonlyArray<AdminTabItem<T>>;
	ariaLabel: string;
	className?: string;
}) {
	return (
		<Tabs
			value={value}
			onValueChange={(next: string) => {
				const selected = items.find((item) => item.value === next);
				if (selected) onValueChange(selected.value);
			}}
			aria-label={ariaLabel}
			className={cn(
				"border-border/70 bg-card flex flex-wrap items-center gap-1 rounded-xl border p-2 shadow-2xs data-horizontal:flex-row",
				className,
			)}
		>
			<TabsList
				aria-label={ariaLabel}
				className={cn(
					"flex w-full flex-wrap items-center gap-1 bg-transparent p-0",
					"group-data-horizontal/tabs:h-auto sm:group-data-horizontal/tabs:h-auto",
				)}
			>
				{items.map((item) => {
					const Icon = item.icon;

					return (
						<TabsTrigger
							key={item.value}
							value={item.value}
							disabled={item.disabled}
							onPointerEnter={item.onIntent}
							onFocus={item.onIntent}
							className={cn(
								"text-muted-foreground h-auto min-h-9 flex-none gap-2 rounded-lg px-3 py-0 font-medium shadow-none transition-colors sm:h-auto",
								"hover:bg-muted/60 hover:text-foreground",
								"data-active:bg-muted data-active:text-foreground data-active:shadow-2xs",
								"group-data-[variant=default]/tabs-list:data-active:bg-muted group-data-[variant=default]/tabs-list:data-active:text-foreground group-data-[variant=default]/tabs-list:data-active:shadow-2xs",
							)}
						>
							{Icon !== undefined && <Icon className="size-4" />}
							<span>{item.label}</span>
							{item.badge}
						</TabsTrigger>
					);
				})}
			</TabsList>
		</Tabs>
	);
}
