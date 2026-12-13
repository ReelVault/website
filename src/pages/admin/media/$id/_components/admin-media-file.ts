import type { Library, MediaFileByIdResponse } from "@reelvault/sdk";

/**
 * `GET /media-files/:id` carries `libraryId`, not the library relation. The admin
 * editor resolves the library separately and hands it to the sections that show
 * its name or decide movie vs TV layout.
 */
export type AdminMediaFile = MediaFileByIdResponse & { library: Pick<Library, "id" | "name" | "type"> };
