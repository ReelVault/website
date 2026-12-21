import { AppErrorState } from "@/components/app-states";
import { QrCode } from "@/components/qr-code";
import { m } from "@/paraglide/messages";

import { QuickConnectCountdown } from "./quick-connect-countdown";

/** QR, pairing code, countdown and status for the sign-in and quick-connect pairing screens. The caller draws the surface. */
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
	qrSize = 240,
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
}) {
	return (
		<div className="flex w-full flex-col items-center gap-4 text-center">
			{error !== null && <AppErrorState title={errorTitle} error={error} onRetry={onRetry} className="w-full text-left" />}

			{qrUrl !== "" && <QrCode value={qrUrl} label={m.auth_quick_connect_scan_qr_code()} size={qrSize} />}

			<div className="flex flex-col items-center gap-1">
				<span className="text-muted-foreground text-xs font-semibold">{codeLabel}</span>
				{isPending ? (
					<div className="text-muted-foreground animate-pulse py-2 text-sm font-medium">{pendingLabel}</div>
				) : (
					<span
						aria-hidden={pairCode === "" ? true : undefined}
						className="text-primary font-mono text-4xl font-black tracking-widest sm:text-5xl"
					>
						{pairCode || placeholder}
					</span>
				)}
			</div>

			{!isExpired && pairExpiresAt > 0 && <QuickConnectCountdown expiresAt={pairExpiresAt} />}

			{/* The live region is the status badge itself, so it is read once. The countdown stays outside: it changes every second. */}
			<div role="status" className="contents">
				{isExpired && <div className="bg-warning/10 text-warning rounded-full px-3 py-1 text-xs font-medium">{m.auth_code_expired()}</div>}
				{!isExpired && pairCode !== "" && error === null && (
					<div className="bg-success/10 text-success flex animate-pulse items-center gap-2 rounded-full px-3 py-1 text-xs font-medium">
						<span className="bg-success size-2 rounded-full" />
						{m.auth_waiting_for_authorization()}
					</div>
				)}
			</div>
		</div>
	);
}
