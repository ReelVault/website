import type { ReactNode } from "react";

import { SectionHeading } from "@/components/section-heading";

/** A details page section: the shared heading followed by its content. */
export function DetailsSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
	return (
		<section className="flex flex-col gap-6">
			<SectionHeading title={title} action={action} />
			{children}
		</section>
	);
}
