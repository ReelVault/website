import { Check } from "lucide-react";

import { SelectableCard } from "@/components/selectable-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Image } from "@/components/ui/image";
import { Label } from "@/components/ui/label";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { m } from "@/paraglide/messages";

import { AVATAR_SEEDS, AVATAR_STYLES, buildDicebearAvatarUrl } from "./avatar-picker-constants";

interface ProfileAvatarSelectorProps {
	activeStyle: string;
	activeSeed: string;
	onSelectStyle: (styleId: string) => void;
	onSelectSeed: (seed: string) => void;
}

export function ProfileAvatarSelector({ activeStyle, activeSeed, onSelectStyle, onSelectSeed }: ProfileAvatarSelectorProps) {
	return (
		<div className="flex min-w-0 flex-col gap-4 md:w-2/3">
			<div className="flex min-w-0 flex-col gap-2">
				<Label tone="muted" size="xs">
					{m.auth_avatar_style()}
				</Label>
				<ScrollArea className="w-full max-w-[calc(100vw-6rem)] whitespace-nowrap md:max-w-none">
					<div className="flex gap-2 overflow-x-auto pb-2 md:grid md:grid-cols-5 md:overflow-visible">
						{AVATAR_STYLES.map((style) => (
							<div key={style.id} className="flex h-20 w-24 shrink-0 md:w-auto">
								<Button
									type="button"
									variant="ghost"
									size="inline"
									onClick={() => onSelectStyle(style.id)}
									className="w-full flex-col justify-center self-stretch"
									selected={activeStyle === style.id}
								>
									<span className="text-xl">{style.icon}</span>
									<span className="text-xs font-bold">{style.name}</span>
								</Button>
							</div>
						))}
					</div>
					<ScrollBar orientation="horizontal" />
				</ScrollArea>
			</div>

			<div className="flex flex-col gap-2">
				<Label tone="muted" size="xs">
					{m.auth_choose_character()}
				</Label>
				<Card variant="muted" padding="dense">
					<div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
						{AVATAR_SEEDS.map((seed) => {
							const isSelected = activeSeed === seed;

							return (
								<SelectableCard
									key={seed}
									selected={isSelected}
									onSelect={() => onSelectSeed(seed)}
									className="relative aspect-square overflow-hidden"
									contentClassName="relative flex h-full items-center justify-center p-1.5"
								>
									<Image src={buildDicebearAvatarUrl(activeStyle, seed)} alt={seed} width={96} height={96} unoptimized loading="lazy" />
									{isSelected && (
										<span className="bg-primary text-primary-foreground pointer-events-none absolute top-1 right-1 flex size-5 items-center justify-center rounded-full shadow">
											<Check className="size-3" aria-hidden="true" />
										</span>
									)}
								</SelectableCard>
							);
						})}
					</div>
				</Card>
			</div>
		</div>
	);
}
