import type { PersonWithRelations, RequireFields } from "@reelvault/sdk";
import { Cake, Clapperboard, Film, Quote } from "lucide-react";
import { SimpleAnimation } from "@/components/simple-animation";
import { ApiImage } from "@/components/ui/api-image";
import { m } from "@/paraglide/messages";
import { currentYear, getYearFromDate } from "@/utils/date-utils";

export function PersonSidebar({
	personData,
}: {
	personData: RequireFields<PersonWithRelations, "id,name,imageId,biography,birthday,knownCredits"> & { updatedAt?: Date | string };
}) {
	const birthdayYear = personData.birthday ? getYearFromDate(personData.birthday) : null;
	const age = personData.birthday ? Math.max(0, currentYear() - new Date(personData.birthday).getFullYear()) : null;

	return (
		<SimpleAnimation
			direction="none"
			className="flex h-fit shrink-0 flex-col gap-6 xl:sticky xl:top-[calc(var(--navbar-height)+1.5rem)] xl:w-80"
		>
			<div className="relative z-10 mx-auto w-full max-w-70 xl:max-w-none">
				<div className="border-border bg-card/60 hover:border-primary/40 aspect-3/4 overflow-hidden rounded-xl border shadow-2xl transition-[border-color] duration-500">
					<ApiImage
						fileId={personData.imageId}
						cacheKey={personData.updatedAt}
						alt={personData.name}
						width={320}
						aspectRatio={3 / 4}
						priority
						className="object-cover"
					/>
				</div>
			</div>

			<div className="grid grid-cols-2 gap-3">
				{[
					{
						icon: <Cake className="size-3.5" aria-hidden="true" />,
						label: m.common_age(),
						value: age ? m.web_person_age_years({ age }) : m.common_no_data(),
					},
					{
						icon: <Clapperboard className="size-3.5" aria-hidden="true" />,
						label: m.common_debut(),
						value: birthdayYear ? m.web_person_born_year({ year: birthdayYear }) : m.common_no_data(),
					},
					...(personData.knownCredits != null
						? [
								{
									icon: <Film className="size-3.5" aria-hidden="true" />,
									label: m.web_person_known_credits(),
									value: m.web_person_known_credits_count({ count: personData.knownCredits }),
								},
							]
						: []),
				].map((stat) => (
					<div key={stat.label} className="border-border/50 bg-card/60 rounded-xl border p-4">
						<div className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
							{stat.icon} <span>{stat.label}</span>
						</div>
						<span className="text-foreground text-base font-semibold">{stat.value}</span>
					</div>
				))}
			</div>

			<div className="border-border/50 bg-card/60 relative space-y-4 rounded-xl border p-6">
				<Quote aria-hidden="true" className="text-primary/10 absolute top-4 right-4 size-8" />
				<h2 className="font-heading text-lg font-bold">{m.web_about_artist()}</h2>
				<p className="text-muted-foreground text-sm leading-relaxed">
					{personData.biography != null && personData.biography !== "" ? personData.biography : m.web_biography_unavailable()}
				</p>
			</div>
		</SimpleAnimation>
	);
}
