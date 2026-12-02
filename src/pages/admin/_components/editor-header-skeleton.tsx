import { Skeleton } from "@/components/ui/skeleton";

/** Shared title/actions skeleton for admin editor pages. */
export function EditorHeaderSkeleton() {
	return (
		<div className="flex items-center justify-between">
			<div className="flex flex-col gap-2">
				<Skeleton className="h-4 w-32" />
				<Skeleton className="h-9 w-64" />
			</div>
			<div className="flex gap-2">
				<Skeleton className="h-9 w-28" />
				<Skeleton className="h-9 w-28" />
			</div>
		</div>
	);
}
