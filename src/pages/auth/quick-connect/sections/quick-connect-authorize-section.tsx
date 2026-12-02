import { Link } from "@tanstack/react-router";
import { CheckCircle2, Sparkles, Tv } from "lucide-react";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { AuthCard } from "../../components/auth-card";

interface QuickConnectAuthorizeSectionProps {
	user: { name: string };
	profile?: { name: string } | null;
	urlCode: string;
	authorizedSuccess: boolean;
	isPending: boolean;
	onAuthorize: () => void;
}

export function QuickConnectAuthorizeSection({
	user,
	profile,
	urlCode,
	authorizedSuccess,
	isPending,
	onAuthorize,
}: QuickConnectAuthorizeSectionProps) {
	return (
		<AuthCard
			icon={<Tv className="size-8" aria-hidden="true" />}
			title={m.auth_device_authorization()}
			subtitle={m.auth_qr_scanned_from_device()}
		>
			<div className="flex flex-col items-center gap-6 text-center">
				{authorizedSuccess ? (
					<Card variant="success" padding="roomy" className="items-center gap-4">
						<CheckCircle2 className="size-12" />
						<div>
							<p className="text-lg font-bold">{m.auth_device_linked()}</p>
							<p className="text-muted-foreground text-xs">{m.auth_second_device_notice()}</p>
						</div>
						<Link to="/" className="mt-2">
							<Button>{m.auth_go_to_library()}</Button>
						</Link>
					</Card>
				) : (
					<div className="flex w-full flex-col gap-6">
						<Card variant="accent" padding="roomy" className="items-center gap-2">
							<span className="text-muted-foreground text-xs font-semibold">{m.auth_detected_device_code()}</span>
							<span className="text-primary font-mono text-4xl font-black tracking-widest sm:text-5xl">{urlCode}</span>
							<span className="text-muted-foreground text-xs">
								{m.auth_device_logged_in_note()}
								<strong>{user.name}</strong>
								{m.auth_quick_connect_as_profile({ label: m.auth_quick_connect_profile_label(), profile: profile?.name ?? "" })}
							</span>
						</Card>

						<AsyncButton
							type="button"
							className="w-full rounded-2xl py-6 font-black tracking-widest uppercase"
							onClick={onAuthorize}
							isPending={isPending}
							pendingLabel={m.auth_quick_connect_authorizing()}
						>
							<Sparkles className="size-5" />
							{m.auth_authorize_device()}
						</AsyncButton>

						<Link to="/" className="text-muted-foreground text-sm hover:underline">
							{m.auth_cancel_to_library()}
						</Link>
					</div>
				)}
			</div>
		</AuthCard>
	);
}
