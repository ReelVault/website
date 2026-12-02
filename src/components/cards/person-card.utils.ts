import type { MetadataWithRelation } from "@reelvault/sdk";
import { defineFields } from "@/client/utils/fields";

export type Cast = MetadataWithRelation["cast"][number];

export const personCardFields = defineFields<Cast>()("character", "data.id", "data.imageId", "data.name", "data.updatedAt");
