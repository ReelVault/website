import type { AdminCreateAnnouncement, AdminUpdateAnnouncement, Announcement } from "@reelvault/sdk";
import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

const PATH = "/admin/announcement";

/**
 * `/admin/announcement` is not an SDK resource yet. The contract types and the
 * transport come from the SDK; only the thin resource binding is local.
 */
class AnnouncementResource extends BaseResource {
	get(): Promise<Announcement | null> {
		return this.request<Announcement | null>(PATH, { skipCache: true });
	}

	create(body: AdminCreateAnnouncement): Promise<Announcement> {
		return this.request<Announcement>(PATH, { method: "POST", body: JSON.stringify(body) });
	}

	update(body: AdminUpdateAnnouncement): Promise<Announcement> {
		return this.request<Announcement>(PATH, { method: "PUT", body: JSON.stringify(body) });
	}

	remove(): Promise<{ success: boolean }> {
		return this.request<{ success: boolean }>(PATH, { method: "DELETE" });
	}
}

const config: ResourceConfig = {
	baseUrl: () => getReelVaultApiUrl(),
	credentials: "include",
	fetcher: apiFetcher,
	maxRetries: 1,
	defaultHeaders: {},
	requestInterceptors: [],
	responseInterceptors: [],
	enableRetry: true,
	timeout: 30_000,
};

const resource = new AnnouncementResource(config);

export const announcementApi = {
	get: () => resource.get(),
	create: (body: AdminCreateAnnouncement) => resource.create(body),
	update: (body: AdminUpdateAnnouncement) => resource.update(body),
	remove: () => resource.remove(),
};
