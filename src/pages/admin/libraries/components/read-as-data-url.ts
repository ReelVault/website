/** Reads a picked file into a data URL for previews and uploads. */
export function readAsDataUrl(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.addEventListener("load", (event) => {
			const result = event.target?.result;
			if (typeof result === "string") resolve(result);
			else reject(new Error("Image could not be read"));
		});
		reader.addEventListener("error", () => reject(reader.error ?? new Error("Image could not be read")));
		reader.readAsDataURL(file);
	});
}
