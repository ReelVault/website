import { useEffect, useRef, useState } from "react";

import { useQuickConnectGenerate } from "@/client/hooks/use-auth";
import { AppErrorState } from "@/components/app-states";
import { CopyIcon } from "@/components/copy-icon";
import { QrCode } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { QuickConnectCountdown } from "../components/quick-connect-countdown";
import { buildQuickConnectUrl } from "../quick-connect-link";

interface Voucher {
	code: string;
	expiresAt: number;
	isExpired: boolean;
}

/** Shows a new voucher, and toasts the outcome of the request that made it. */
function voucherCallbacks(onVoucher: (voucher: Voucher) => void) {
	return {
		onSuccess: (res: { code: string; expiresIn: number }) => {
			onVoucher({ code: res.code, expiresAt: Date.now() + res.expiresIn * 1000, isExpired: false });
			toast.success(m.auth_login_code_generated());
		},
		onError: (error: unknown) => {
			toastError(m.auth_code_generation_error(), error);
		},
	};
}

/**
 * QR code and code for another device, made as the block mounts. "New code" makes another one. An expired code
 * stays on screen until then, so nothing is made on its own.
 */
export function QuickConnectVoucherSection() {
	const { mutate: generateVoucher, isPending, isError, error } = useQuickConnectGenerate();
	const { hasCopied, copy, reset } = useCopyToClipboard();
	const [voucher, setVoucher] = useState<Voucher | null>(null);
	const origin = typeof window !== "undefined" ? window.location.origin : "";

	// The first code is made as the block mounts. StrictMode mounts twice in development; the ref keeps that to one request.
	const madeFirstCode = useRef(false);
	useEffect(() => {
		if (madeFirstCode.current) return;

		madeFirstCode.current = true;
		generateVoucher(undefined, voucherCallbacks(setVoucher));
	}, [generateVoucher]);

	const generate = () => {
		if (isPending) return;

		reset();
		generateVoucher(undefined, voucherCallbacks(setVoucher));
	};

	const markExpired = () => {
		setVoucher((current) => (current === null || current.isExpired ? current : { ...current, isExpired: true }));
	};

	const renderBody = () => {
		if (voucher === null) {
			return isError ? (
				<AppErrorState title={m.auth_code_generation_error()} error={error} onRetry={generate} className="w-full text-left" />
			) : (
				<p className="text-muted-foreground animate-pulse text-sm font-medium">{m.auth_generating_ellipsis()}</p>
			);
		}

		const qrUrl = buildQuickConnectUrl({ origin, kind: "redeem", code: voucher.code });

		return (
			<>
				{qrUrl !== "" && <QrCode value={qrUrl} label={m.auth_quick_connect_scan_qr_code()} size={240} />}

				<div className="flex items-center gap-1">
					<span className="text-primary font-mono text-4xl font-black tracking-widest">{voucher.code}</span>
					{!voucher.isExpired && (
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							aria-label={m.auth_copy_code()}
							onClick={() => detach(copy(voucher.code, m.auth_quick_connect_code()))}
						>
							<CopyIcon copied={hasCopied} className="size-4" />
						</Button>
					)}
				</div>

				{voucher.isExpired ? (
					<span className="bg-warning/10 text-warning rounded-full px-3 py-1 text-xs font-medium">{m.auth_code_expired()}</span>
				) : (
					<QuickConnectCountdown expiresAt={voucher.expiresAt} onExpire={markExpired} />
				)}

				<Button
					type="button"
					variant={voucher.isExpired ? "default" : "outline"}
					size={voucher.isExpired ? "lg" : "sm"}
					onClick={generate}
					disabled={isPending}
				>
					{m.auth_new_code()}
				</Button>
			</>
		);
	};

	return (
		<Card padding="roomy" className="items-center text-center">
			<h2 className="font-heading text-base font-semibold">{m.auth_quick_connect_show_qr_code()}</h2>
			{renderBody()}
		</Card>
	);
}
