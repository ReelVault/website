import type { LibraryCardSize } from "@/utils/library-view-preferences";

export const CARD_SIZE_GRID_CLASS: Record<LibraryCardSize, string> = {
	compact: "grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-10 2xl:grid-cols-12",
	normal: "poster-shelf",
	large: "grid grid-cols-1 gap-x-4 gap-y-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
};
