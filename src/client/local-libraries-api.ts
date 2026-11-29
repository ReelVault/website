import type { CreateLibrary, LibraryWithRelations, PaginatedResponse, UpdateLibrary } from "@reelvault/sdk";
import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/**
 * The SDK contract predates local videos. These types are the SDK shapes with
 * the server's extra `local_videos` member; no field is duplicated by hand.
 */
export type LocalLibraryType = LibraryWithRelations["type"] | "local_videos";
export type LocalCreateLibrary = Omit<CreateLibrary, "type"> & { type: LocalLibraryType };
export type LocalUpdateLibrary = Omit<UpdateLibrary, "type"> & { type?: LocalLibraryType | undefined };
export type LocalLibraryWithRelations = Omit<LibraryWithRelations, "type"> & { type: LocalLibraryType };

export interface LocalLibraryQuery {
	type?: LocalLibraryType | undefined;
	fields?: string | undefined;
}

/** The list/create/update bindings widen only the library type; the SDK transport is reused. */
class LocalLibrariesResource extends BaseResource {
	getAll(query: LocalLibraryQuery = {}): Promise<PaginatedResponse<LocalLibraryWithRelations>> {
		return this._get<PaginatedResponse<LocalLibraryWithRelations>>("/libraries", { query });
	}

	getById(id: string, fields?: string): Promise<LocalLibraryWithRelations> {
		return this._get<LocalLibraryWithRelations>(`/libraries/${encodeURIComponent(id)}`, { query: fields === undefined ? {} : { fields } });
	}

	create(body: LocalCreateLibrary): Promise<LocalLibraryWithRelations> {
		return this._post<LocalLibraryWithRelations>("/libraries", { body: JSON.stringify(body) });
	}

	update(id: string, body: LocalUpdateLibrary): Promise<LocalLibraryWithRelations> {
		return this._patch<LocalLibraryWithRelations>(`/libraries/${encodeURIComponent(id)}`, { body: JSON.stringify(body) });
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

const resource = new LocalLibrariesResource(config);

export const localLibrariesApi = {
	getAll: (query?: LocalLibraryQuery) => resource.getAll(query),
	getById: (id: string, fields?: string) => resource.getById(id, fields),
	create: (body: LocalCreateLibrary) => resource.create(body),
	update: (id: string, body: LocalUpdateLibrary) => resource.update(id, body),
};
