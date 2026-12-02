import { Link } from "@tanstack/react-router";
import { ArrowLeft, RefreshCw, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { AuthCard } from "../../components/auth-card";
import { QuickConnectPairPanel } from "../components/quick-connect-pair-panel";

interface QuickConnectPairSectionProps {
	pairCode: string;
	pairExpiresAt: number;
	isExpired: boolean;
	qrUrl: string;
	isPending: boolean;
	error: Error | null;
	onStartPairing: () => void;
	onSwitchToRedeem: () => void;
}

export function QuickConnectPairSection({
	pairCode,
	pairExpiresAt,
	isExpired,
	qrUrl,
	isPending,
	error,
	onStartPairing,
	onSwitchToRedeem,
}: QuickConnectPairSectionProps) {
	return (
		<AuthCard icon={<Tv className="size-7" aria-hidden="true" />} title={m.auth_quick_login()} subtitle={m.auth_scan_qr_hint()}>
			<div className="mt-8 flex flex-col items-center gap-6">
				<QuickConnectPairPanel
					qrUrl={qrUrl}
					pairCode={pairCode}
					pairExpiresAt={pairExpiresAt}
					isExpired={isExpired}
					isPending={isPending}
					error={error}
					errorTitle={m.auth_code_generation_error()}
					onRetry={onStartPairing}
					codeLabel={m.auth_pairing_code_label()}
					pendingLabel={m.auth_generating_ellipsis()}
					placeholder={m.auth_pair_code_placeholder()}
					qrSize={190}
					framedQr
				/>

				<Card size="xs" variant="subtle" padding="compact" className="w-full gap-2 text-left">
					<p className="text-foreground font-bold">{m.auth_how_it_works()}</p>
					<ol className="list-decimal space-y-1 pl-4">
						<li>
							<strong>{m.auth_option_a_fastest()}</strong> {m.auth_point_camera_hint()}
						</li>
						<li>
							<strong>{m.auth_option_b()}</strong> {m.auth_on_logged_in_device()} <strong>{m.auth_devices()}</strong>{" "}
							{m.auth_enter_code_instruction({ code: pairCode })}
						</li>
					</ol>
				</Card>

				<div className="flex w-full flex-col gap-3">
					<Button type="button" variant="outline" onClick={onStartPairing} disabled={isPending}>
						<RefreshCw className="size-4" />
						{m.auth_generate_new_code()}
					</Button>

					<Button type="button" variant="ghost" onClick={onSwitchToRedeem} size="sm">
						{m.auth_have_code_manual()}
					</Button>

					<Link to="/auth/login" className="text-center">
						<Button tone="muted" type="button" variant="ghost" size="sm">
							<ArrowLeft className="size-4" />
							{m.auth_back_to_traditional_login()}
						</Button>
					</Link>
				</div>
			</div>
		</AuthCard>
	);
}
