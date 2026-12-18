export type UploadFileRejection = "type" | "size";

export interface UploadFileRule {
	maxBytes: number;
	mimeTypes?: readonly string[];
	extensions?: readonly string[];
}

export interface UploadFileCandidate {
	name?: string | undefined;
	size: number;
	type?: string | undefined;
}

/** Checks a picked file against the server's type/extension allowlist and size cap before upload. */
export function validateUploadFile(file: UploadFileCandidate, rule: UploadFileRule): UploadFileRejection | null {
	if (rule.mimeTypes && !rule.mimeTypes.includes(file.type ?? "")) return "type";
	if (rule.extensions) {
		const name = (file.name ?? "").toLowerCase();
		if (!rule.extensions.some((extension) => name.endsWith(extension))) return "type";
	}
	if (file.size > rule.maxBytes) return "size";

	return null;
}
