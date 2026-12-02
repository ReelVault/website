import { AppErrorState } from "@/components/app-states";
import { QrCode } from "@/components/qr-code";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { QuickConnectCountdown } from "./quick-connect-countdown";

/** QR + pairing code + countdown, shared by the login and quick-connect routes. */
export function QuickConnectPairPanel({
	qrUrl,
	pairCode,
	pairExpiresAt,
	isExpired,
	isPending,
	error,
	errorTitle,
	onRetry,
	codeLabel,
	pendingLabel,
	placeholder,
	qrSize = 160,
	framedQr = false,
}: {
	qrUrl: string;
	pairCode: string;
	pairExpiresAt: number;
	isExpired: boolean;
	isPending: boolean;
	error: Error | null;
	errorTitle: string;
	onRetry?: () => void;
	codeLabel: string;
	pendingLabel: string;
	placeholder: string;
	qrSize?: number;
	framedQr?: boolean;
}) {
	return (
		<>
			{error !== null && <AppErrorState title={errorTitle} error={error} onRetry={onRetry} />}

			<Card variant="accent" padding="roomy" className="items-center gap-4 text-center">
				{qrUrl !== "" && (
					<div className="relative">
						<QrCode value={qrUrl} size={qrSize} />
						{framedQr && <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-black/10 ring-inset" />}
					</div>
				)}

				<div className="flex flex-col items-center gap-1">
					<span className="text-muted-foreground text-xs font-semibold">{codeLabel}</span>
					{isPending ? (
						<div className="text-muted-foreground animate-pulse py-2 text-sm font-medium">{pendingLabel}</div>
					) : (
						<span className="text-primary font-mono text-4xl font-black tracking-widest sm:text-5xl">{pairCode || placeholder}</span>
					)}
				</div>

				{isExpired ? (
					<div className="bg-warning/10 text-warning rounded-full px-3 py-1 text-xs font-medium">{m.auth_code_expired()}</div>
				) : (
					<>
						{pairExpiresAt > 0 && <QuickConnectCountdown expiresAt={pairExpiresAt} />}
						<div className="bg-success/10 text-success flex animate-pulse items-center gap-2 rounded-full px-3 py-1 text-xs font-medium">
							<span className="bg-success size-2 rounded-full" />
							{m.auth_waiting_for_authorization()}
						</div>
					</>
				)}
			</Card>
		</>
	);
}
