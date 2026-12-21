import { cn } from "cn";
import type { ComponentProps } from "react";

import { Loader2Icon } from "@/components/eager-icons";
import { m } from "@/paraglide/messages";

const SPINNER_SIZE = {
	xs: "size-3",
	sm: "size-3.5",
	default: "size-4",
	lg: "size-5",
	xl: "size-8",
} as const;

function Spinner({ className, size = "default", ...props }: ComponentProps<"svg"> & { size?: keyof typeof SPINNER_SIZE }) {
	return (
		<Loader2Icon
			aria-hidden={false}
			data-slot="spinner"
			role="status"
			aria-label={m.components_states_loading()}
			className={cn("animate-spin", SPINNER_SIZE[size], className)}
			{...props}
		/>
	);
}

export { Spinner };
