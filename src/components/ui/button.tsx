import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { buttonVariants } from "./button-variants";

function Button({
	className,
	variant = "default",
	size = "default",
	shape = "default",
	tone = "default",
	selected = false,
	nativeButton,
	role,
	...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
	// Base UI gives a non-native button role="button". Every nativeButton={false} use in this app renders a link,
	// so it keeps link semantics unless the caller sets a role.
	const resolvedRole = role ?? (nativeButton === false ? "link" : undefined);

	return (
		<ButtonPrimitive
			data-slot="button"
			nativeButton={nativeButton}
			role={resolvedRole}
			className={cn(buttonVariants({ variant, size, shape, tone, selected, className }))}
			{...props}
		/>
	);
}

export { Button };
