import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { lazyTranslateError } from "./translate-error-lazy";

export function toastError(message: string, err?: unknown, fallback: string = m.common_network_error()) {
	detach(async () => {
		// The catalog is loaded on the first error and reused; a failed load still
		// shows the toast, just without the translated description.
		toast.error(message, { description: await lazyTranslateError(err, fallback) });
	});
}

export function toastSuccess(message: string) {
	toast.success(message);
}
