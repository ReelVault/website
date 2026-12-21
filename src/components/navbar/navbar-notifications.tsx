import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bell, BellOff, Check, CheckCheck } from "lucide-react";
import { startTransition, useState } from "react";

import { useNewIn7DaysCount } from "@/client/hooks/use-library-metadata";
import { useNotifications, useUnreadNotificationCount } from "@/client/hooks/use-notifications";
import { librariesQueryOptions } from "@/client/library-queries";
import { AppErrorState } from "@/components/app-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { SkeletonList } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { formatTimeAgo } from "@/utils/format-utils";
import { addedFromLast7Days } from "@/utils/new-in-7-days";
import { getNotificationColor, getNotificationIcon, getNotificationText } from "@/utils/notification-utils";
import { safeInternalPath } from "@/utils/safe-link";

import { NewIn7DaysEntry } from "./new-in-7-days-entry";

type Notification = ReturnType<typeof useNotifications>["notifications"][number];
interface QuickTarget {
	id: string;
	type: "movies" | "tv_shows";
	metadataType: "movie" | "tv_show";
}

function resolveTarget(firstMovieLibrary: { id: string } | undefined, firstShowLibrary: { id: string } | undefined): QuickTarget | null {
	if (firstMovieLibrary) return { id: firstMovieLibrary.id, type: "movies", metadataType: "movie" };
	if (firstShowLibrary) return { id: firstShowLibrary.id, type: "tv_shows", metadataType: "tv_show" };

	return null;
}

function NotificationsHeader({
	unreadCount,
	isMarkingAllRead,
	onMarkAllRead,
}: {
	unreadCount: number;
	isMarkingAllRead: boolean;
	onMarkAllRead: () => void;
}) {
	return (
		<div className="border-border/40 flex items-center justify-between border-b px-4 py-3">
			<div className="flex items-center gap-2">
				<span className="text-foreground text-sm font-semibold">{m.user_notifications_heading()}</span>
				{unreadCount > 0 && (
					<Badge weight="semibold" variant="secondary" size="compact">
						{unreadCount}
					</Badge>
				)}
			</div>
			{unreadCount > 0 && (
				<Button
					tone="muted"
					type="button"
					variant="ghost"
					size="xs"
					disabled={isMarkingAllRead}
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						onMarkAllRead();
					}}
					title={m.components_navbar_clear_notifications()}
				>
					<CheckCheck className="size-3.5" aria-hidden="true" />
					<span>{m.components_navbar_clear_word()}</span>
				</Button>
			)}
		</div>
	);
}

function NotificationIcon({ Icon }: { Icon: LucideIcon }) {
	return <Icon className="size-4" aria-hidden="true" />;
}

function NotificationItem({
	notification,
	isMarkingRead,
	onMarkRead,
	onActivate,
}: {
	notification: Notification;
	isMarkingRead: boolean;
	onMarkRead: (id: string) => void;
	onActivate: (notification: Notification, isRead: boolean) => void;
}) {
	const isRead = Boolean(notification.readAt);
	const { title, body } = getNotificationText(notification);
	const Icon = getNotificationIcon(notification.type);
	const colorClass = getNotificationColor(notification.type);
	const timeAgo = formatTimeAgo(notification.createdAt);

	return (
		<div className="relative">
			<DropdownMenuItem
				key={notification.id}
				closeOnClick={Boolean(notification.link)}
				onClick={() => onActivate(notification, isRead)}
				className="group flex items-start"
			>
				<div className="flex w-full items-start gap-3">
					<div className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-sm", colorClass)}>
						<NotificationIcon Icon={Icon} />
					</div>

					<div className={cn("min-w-0 flex-1", !isRead && "pr-8")}>
						<div className="flex items-center justify-between gap-1">
							<span className={cn("truncate text-xs font-semibold", isRead ? "text-muted-foreground" : "text-foreground")}>{title}</span>
							<span className="text-muted-foreground shrink-0 text-xs">{timeAgo}</span>
						</div>
						{body && <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed">{body}</p>}
					</div>
				</div>
			</DropdownMenuItem>

			{/* Sibling of the menu item, never its child: a focusable control
			    nested inside a composite menuitem is unreachable by the menu's
			    keyboard model and misreported to assistive technology. */}
			{!isRead && (
				<Button
					tone="muted"
					type="button"
					variant="ghost"
					size="icon-xs"
					className="absolute top-2 right-2"
					title={m.components_navbar_mark_read()}
					aria-label={m.components_navbar_mark_read_named({ title })}
					disabled={isMarkingRead}
					onClick={() => onMarkRead(notification.id)}
				>
					<Check className="size-3.5" aria-hidden="true" />
				</Button>
			)}
		</div>
	);
}

function NotificationsList({
	isLoading,
	error,
	hasData,
	notifications,
	isMarkingRead,
	onMarkRead,
	onActivate,
	onRetry,
}: {
	isLoading: boolean;
	error: ReturnType<typeof useNotifications>["error"];
	hasData: boolean;
	notifications: Notification[];
	isMarkingRead: boolean;
	onMarkRead: (id: string) => void;
	onActivate: (notification: Notification, isRead: boolean) => void;
	onRetry: () => void;
}) {
	return (
		<>
			{isLoading && (
				<div className="flex flex-col gap-2 p-3">
					<SkeletonList count={3} itemClassName="h-14" />
				</div>
			)}

			{!isLoading && error && !hasData && (
				<div className="p-3">
					<AppErrorState error={error} onRetry={onRetry} />
				</div>
			)}

			{!(isLoading || (error && !hasData)) && notifications.length === 0 && (
				<Empty className="py-8">
					<EmptyHeader>
						<EmptyMedia variant="icon">
							<BellOff aria-hidden="true" />
						</EmptyMedia>
						<EmptyDescription>{m.components_navbar_no_notifications()}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			)}

			{!isLoading &&
				notifications.map((notification) => (
					<NotificationItem
						key={notification.id}
						notification={notification}
						isMarkingRead={isMarkingRead}
						onMarkRead={onMarkRead}
						onActivate={onActivate}
					/>
				))}
		</>
	);
}

export function NavbarNotifications() {
	const [open, setOpen] = useState(false);
	const [addedFrom, setAddedFrom] = useState(addedFromLast7Days);
	const navigate = useNavigate();
	const unreadNotifications = useUnreadNotificationCount();
	const unreadCount = unreadNotifications.data?.count ?? 0;
	// The dropdown preview needs at most 5 items — keep the list request until
	// the user actually opens the menu; the unread count badge stays live.
	const { notifications, isLoading, error, hasData, refetch, markRead, markAllRead, isMarkingRead, isMarkingAllRead } = useNotifications(
		false,
		{
			enabled: open,
		},
	);

	// The shortcut targets the first library of a type; it is resolved while the menu is open,
	// so the bell adds no library requests until the user looks at it.
	const movieLibraries = useQuery({ ...librariesQueryOptions("movies"), enabled: open });
	const showLibraries = useQuery({ ...librariesQueryOptions("tv_shows"), enabled: open });
	const target = resolveTarget(movieLibraries.data?.data[0], showLibraries.data?.data[0]);
	const newIn7DaysCount = useNewIn7DaysCount({
		libraryId: target?.id ?? "",
		type: target?.metadataType ?? "movie",
		addedFrom,
		enabled: open && target !== null,
	});

	const quickNotifications = notifications.slice(0, 5);

	const handleMarkAllRead = () => {
		startTransition(async () => {
			await markAllRead();
		});
	};

	const handleMarkRead = (id: string) => {
		startTransition(async () => {
			await markRead(id);
		});
	};

	const handleActivate = (notification: Notification, isRead: boolean) => {
		startTransition(async () => {
			if (!isRead) {
				await markRead(notification.id);
			}

			// Server-provided links navigate only when they are internal app paths.
			const internalLink = safeInternalPath(notification.link);
			if (internalLink) {
				setOpen(false);
				await navigate({ to: internalLink });
			}
		});
	};

	return (
		<DropdownMenu
			open={open}
			onOpenChange={(next) => {
				if (next) setAddedFrom(addedFromLast7Days());
				setOpen(next);
			}}
		>
			<DropdownMenuTrigger
				render={
					<Button
						aria-label={unreadCount ? m.components_navbar_notifications_aria({ unreadCount }) : m.components_navbar_notifications()}
						variant="ghost"
						size="icon-lg"
						className="relative"
					>
						<Bell data-icon="inline-start" aria-hidden="true" />
						{unreadCount > 0 && <span className="bg-primary absolute top-2 right-2 size-1.5 rounded-full" />}
					</Button>
				}
			/>

			<DropdownMenuContent align="end" sideOffset={8} className="w-[min(24rem,calc(100vw-2rem))] p-0">
				<NotificationsHeader unreadCount={unreadCount} isMarkingAllRead={isMarkingAllRead} onMarkAllRead={handleMarkAllRead} />

				{target && (
					<div className="border-border/40 border-b p-2">
						<NewIn7DaysEntry libraryId={target.id} libraryType={target.type} count={newIn7DaysCount.data ?? undefined} />
					</div>
				)}

				<div className="divide-border/20 max-h-88 divide-y overflow-y-auto">
					<NotificationsList
						isLoading={isLoading}
						error={error}
						hasData={hasData}
						notifications={quickNotifications}
						isMarkingRead={isMarkingRead}
						onMarkRead={handleMarkRead}
						onActivate={handleActivate}
						onRetry={() => detach(refetch())}
					/>
				</div>

				<div className="border-border/40 border-t p-2">
					<Button
						variant="primary-ghost"
						size="sm"
						nativeButton={false}
						render={<Link to="/notifications" onClick={() => setOpen(false)} />}
						className="w-full justify-center"
					>
						<span>{m.components_navbar_view_all_notifications()}</span>
						<ArrowRight className="size-3.5" aria-hidden="true" />
					</Button>
				</div>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
