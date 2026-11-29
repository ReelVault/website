import type { AdminCreateAnnouncement, AdminUpdateAnnouncement } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { announcementApi } from "../announcement-api";
import { adminKeys, viewerKeys } from "../utils/query-keys";

/** The banner is a singleton: writes refresh both the admin form and the bootstrap the header reads. */
export function useAdminAnnouncement() {
	const queryClient = useQueryClient();

	const query = useQuery({
		queryKey: adminKeys.announcement(),
		queryFn: () => announcementApi.get(),
		staleTime: Number.POSITIVE_INFINITY,
	});

	const refresh = async () => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: adminKeys.announcement() }),
			queryClient.invalidateQueries({ queryKey: viewerKeys.bootstrap() }),
		]);
	};

	const create = useMutation({
		mutationFn: (body: AdminCreateAnnouncement) => announcementApi.create(body),
		onSuccess: async () => {
			toast.success(m.toast_announcement_saved());
			await refresh();
		},
		onError: (error) => toastError(m.toast_announcement_save_error(), error),
	});

	const update = useMutation({
		mutationFn: (body: AdminUpdateAnnouncement) => announcementApi.update(body),
		onSuccess: async () => {
			toast.success(m.toast_announcement_saved());
			await refresh();
		},
		onError: (error) => toastError(m.toast_announcement_save_error(), error),
	});

	const remove = useMutation({
		mutationFn: () => announcementApi.remove(),
		onSuccess: async () => {
			toast.success(m.toast_announcement_deleted());
			await refresh();
		},
		onError: (error) => toastError(m.toast_announcement_delete_error(), error),
	});

	return {
		announcement: query.data ?? null,
		isLoading: query.isLoading,
		isFetching: query.isFetching,
		error: query.error,
		refetch: query.refetch,
		create,
		update,
		remove,
	};
}
