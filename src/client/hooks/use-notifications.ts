import type { Notification, Page } from "@reelvault/sdk";
import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { notificationKeys } from "../utils/query-keys";

export const notificationsQueryOptions = (unreadOnly = false) =>
	queryOptions({
		queryKey: notificationKeys.list(unreadOnly),
		queryFn: async () => (await reelvault.notifications.list({ page: 1, limit: 50, unreadOnly })).data,
		staleTime: 1000 * 60 * 5,
	});

/** One page of notifications, filtered on the server by read state and type. */
export function useNotificationsPage(params: { page: number; limit?: number; unreadOnly: boolean; type?: string }) {
	const { page, limit = 25, unreadOnly, type } = params;

	return useQuery({
		queryKey: notificationKeys.page({ page, limit, unreadOnly, type }),
		queryFn: () => reelvault.notifications.list({ page, limit, unreadOnly, type }),
		placeholderData: keepPreviousData,
		staleTime: 1000 * 60 * 5,
	});
}

/** Every notification type the profile has received, from the server's distinct-types read; the mute settings offer exactly these. */
export function useReceivedNotificationTypes() {
	const query = useQuery({
		queryKey: notificationKeys.types(),
		queryFn: () => reelvault.notifications.listTypes(),
		staleTime: 1000 * 60 * 5,
	});

	return {
		types: query.data?.types ?? [],
		hasData: query.data !== undefined,
		isLoading: query.isLoading,
		isError: query.isError,
		error: query.error,
		refetch: query.refetch,
	};
}

/** Cache-entry shape guards for the optimistic mark-all patch (entries under one prefix hold three different shapes). */
function isNotificationArray(data: unknown): data is Notification[] {
	return Array.isArray(data);
}

function isNotificationPage(data: unknown): data is Page<Notification> {
	return typeof data === "object" && data !== null && Array.isArray(Reflect.get(data, "data"));
}

function isUnreadCount(data: unknown): data is { count: number } {
	return typeof data === "object" && data !== null && typeof Reflect.get(data, "count") === "number";
}

export function useNotifications(unreadOnly = false, options?: { enabled?: boolean }) {
	const queryClient = useQueryClient();
	const query = useQuery({ ...notificationsQueryOptions(unreadOnly), enabled: options?.enabled ?? true });

	const invalidateNotifications = () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
	const markReadMutation = useMutation({
		mutationFn: (notificationId: string) => reelvault.notifications.markRead(notificationId),
		onSuccess: invalidateNotifications,
		onError: (error) => toastError(m.toast_notification_mark_failed(), error),
	});
	const markAllReadMutation = useMutation({
		mutationFn: (type?: string) => reelvault.notifications.markAllRead(type),
		// Optimistic: every cached list/page under the notifications prefix marks
		// the affected rows read at once (type-scoped when a type is given, and
		// rows leave unread-only lists), and an unscoped mark-all zeroes the
		// unread count. A type-scoped count cannot be derived provably from a
		// cached page, so it stays for the refetch to correct. Failure restores
		// the whole snapshot.
		onMutate: async (type?: string) => {
			await queryClient.cancelQueries({ queryKey: notificationKeys.all });
			const previous = queryClient.getQueriesData({ queryKey: notificationKeys.all });
			const isAffected = (notification: Notification) => notification.readAt === null && (type === undefined || notification.type === type);
			const markRead = (notification: Notification): Notification =>
				isAffected(notification) ? { ...notification, readAt: new Date().toISOString() } : notification;

			for (const [queryKey, data] of previous) {
				const kind = queryKey[1];
				if (kind === "list" && isNotificationArray(data)) {
					const onlyUnread = queryKey[2] === true;
					queryClient.setQueryData(
						queryKey,
						onlyUnread ? data.filter((notification) => !isAffected(notification)) : data.map((notification) => markRead(notification)),
					);
				} else if (kind === "page" && isNotificationPage(data)) {
					const pageParams = queryKey[2] ?? {};
					const onlyUnread = typeof pageParams === "object" && Reflect.get(pageParams, "unreadOnly") === true;
					const removed = data.data.filter((notification) => isAffected(notification)).length;
					queryClient.setQueryData(queryKey, {
						...data,
						data: onlyUnread
							? data.data.filter((notification) => !isAffected(notification))
							: data.data.map((notification) => markRead(notification)),
						total: onlyUnread && data.total !== null ? data.total - removed : data.total,
					});
				} else if (kind === "unread-count" && type === undefined && isUnreadCount(data)) {
					queryClient.setQueryData(queryKey, { ...data, count: 0 });
				}
			}

			return { previous };
		},
		onSuccess: async () => {
			toast.success(m.hooks_all_notifications_marked());
			await invalidateNotifications();
		},
		onError: (error, _type, context) => {
			if (context?.previous) {
				for (const [queryKey, data] of context.previous) {
					queryClient.setQueryData(queryKey, data);
				}
			}
			toastError(m.toast_notifications_mark_failed(), error);
		},
	});

	const deleteMutation = useMutation({
		mutationFn: (notificationId: string) => reelvault.notifications.delete(notificationId),
		onSuccess: invalidateNotifications,
		onError: (error) => toastError(m.toast_notification_dismiss_failed(), error),
	});
	const deleteManyMutation = useMutation({
		mutationFn: (ids: string[]) => reelvault.notifications.bulkDelete(ids),
		onSuccess: invalidateNotifications,
		onError: (error) => toastError(m.toast_notification_dismiss_failed(), error),
	});

	return {
		notifications: query.data ?? [],
		hasData: query.data !== undefined,
		isLoading: query.isLoading,
		error: query.error,
		refetch: query.refetch,
		markRead: markReadMutation.mutateAsync,
		markAllRead: markAllReadMutation.mutateAsync,
		isMarkingRead: markReadMutation.isPending,
		isMarkingAllRead: markAllReadMutation.isPending,
		deleteNotification: deleteMutation.mutateAsync,
		deleteNotifications: deleteManyMutation.mutateAsync,
		isDismissing: deleteMutation.isPending || deleteManyMutation.isPending,
	};
}

export function useUnreadNotificationCount() {
	return useQuery({
		queryKey: notificationKeys.unreadCount(),
		queryFn: () => reelvault.notifications.getUnreadCount(),
		staleTime: 1000 * 60 * 5,
	});
}
