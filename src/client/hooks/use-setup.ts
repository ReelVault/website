import { useMutation } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";

export function useCreateAdmin() {
	// react-doctor-disable-next-line react-doctor/query-mutation-missing-invalidation -- initial setup step redirects to login
	return useMutation({
		mutationFn: ({ name, email, password, setupToken }: { name: string; email: string; password: string; setupToken: string }) =>
			reelvault.setup.createAdmin({ name, email, password }, setupToken),
		onError: (error) => toastError(m.setup_failed_to_configure(), error),
	});
}
