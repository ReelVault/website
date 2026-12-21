import type { ReactElement, ReactNode } from "react";

import {
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { m } from "@/paraglide/messages";

export interface ConfirmActionProps {
	nativeButton?: boolean;
	trigger?: ReactElement;
	title: string;
	description: ReactNode;
	confirmLabel?: string;
	confirmDisabled?: boolean | undefined;
	onConfirm: () => unknown;
	onError?: (error: unknown) => void;
	className?: string;
	children?: ReactNode;
	/** Controlled open state, for a dialog opened from several places (menu items, buttons). */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export interface ConfirmActionContentProps {
	title: string;
	description: ReactNode;
	confirmLabel?: string;
	confirmDisabled?: boolean | undefined;
	isPending: boolean;
	onConfirm: () => void;
}

/**
 * The alert-dialog content only. The root, trigger and open/pending state live
 * in the eager `ConfirmAction` wrapper (`confirm-action.tsx`) so the trigger
 * renders on first paint; this subtree is lazy-loaded and mounts on open.
 */
export function ConfirmActionContent({
	title,
	description,
	confirmLabel = m.common_confirm(),
	isPending,
	confirmDisabled = false,
	onConfirm,
}: ConfirmActionContentProps) {
	return (
		<AlertDialogContent>
			<AlertDialogHeader>
				<AlertDialogTitle>{title}</AlertDialogTitle>
				<AlertDialogDescription>{description}</AlertDialogDescription>
			</AlertDialogHeader>
			<AlertDialogFooter>
				<AlertDialogCancel disabled={isPending}>{m.common_cancel()}</AlertDialogCancel>
				<AlertDialogAction type="button" variant="destructive" disabled={isPending || confirmDisabled} onClick={onConfirm}>
					{isPending && <Spinner data-icon="inline-start" aria-hidden="true" />}
					{isPending && m.common_processing()}
					{!isPending && confirmLabel}
				</AlertDialogAction>
			</AlertDialogFooter>
		</AlertDialogContent>
	);
}
