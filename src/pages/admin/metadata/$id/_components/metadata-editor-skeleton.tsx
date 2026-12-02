import { Skeleton } from "@/components/ui/skeleton";
import { EditorHeaderSkeleton } from "@/pages/admin/_components/editor-header-skeleton";

export function MetadataEditorSkeleton() {
	return (
		<div className="flex flex-col gap-6">
			<EditorHeaderSkeleton />
			<Skeleton className="h-48 w-full" />
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
				<Skeleton className="h-96 w-full lg:col-span-2" />
				<Skeleton className="h-96 w-full" />
			</div>
		</div>
	);
}
