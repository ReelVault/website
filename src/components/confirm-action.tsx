import { lazy, Suspense, startTransition, useRef, useState } from "react";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { detach } from "@/lib/detach";
import type { ConfirmActionProps } from "./confirm-action-content";

// The trigger stays eager so destructive actions exist from the first paint
// (and stay keyboard-reachable); only the dialog content subtree is lazy and
// mounts on first open (kept mounted afterwards for its exit animation).
// Hovering/focusing the trigger warms the chunk so the first open is instant.
const preloadConfirmActionContent = () => import("@/components/confirm-action-content");

const LazyConfirmActionContent = lazy(async () => {
	const mod = await preloadConfirmActionContent();

	return { default: mod.ConfirmActionContent };
});

export function ConfirmAction(props: ConfirmActionProps) {
	const {
		nativeButton,
		trigger,
		title,
		description,
		confirmLabel,
		onConfirm,
		onError,
		className,
		children,
		open: controlledOpen,
		onOpenChange,
	} = props;
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const open = controlledOpen ?? uncontrolledOpen;
	const [everOpened, setEverOpened] = useState(false);
	const [isPending, setIsPending] = useState(false);
	const warmedRef = useRef(false);

	const setOpen = (nextOpen: boolean) => {
		if (nextOpen) setEverOpened(true);
		setUncontrolledOpen(nextOpen);
		onOpenChange?.(nextOpen);
	};

	const handleConfirm = (): void => {
		// Transition consumes the async confirmation without a floating promise.
		startTransition(async () => {
			setIsPending(true);
			try {
				await onConfirm();
				setOpen(false);
			} catch (error) {
				onError?.(error);
			}

			setIsPending(false);
		});
	};

	const handleOpenChange = (nextOpen: boolean) => {
		if (!isPending) setOpen(nextOpen);
	};

	const warm = () => {
		if (warmedRef.current) return;
		warmedRef.current = true;
		detach(preloadConfirmActionContent());
	};

	return (
		<AlertDialog open={open} onOpenChange={handleOpenChange}>
			{(trigger !== undefined || children !== undefined) && (
				<AlertDialogTrigger nativeButton={nativeButton} render={trigger} className={className} onPointerEnter={warm} onFocus={warm}>
					{children}
				</AlertDialogTrigger>
			)}
			{(everOpened || open) && (
				<Suspense fallback={null}>
					<LazyConfirmActionContent
						title={title}
						description={description}
						confirmLabel={confirmLabel}
						isPending={isPending}
						onConfirm={handleConfirm}
					/>
				</Suspense>
			)}
		</AlertDialog>
	);
}
