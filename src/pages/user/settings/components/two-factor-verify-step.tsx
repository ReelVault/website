import { Copy, QrCode } from "lucide-react";
import type React from "react";
import { useState } from "react";

import { QrSvg } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { copyToClipboard } from "@/utils/clipboard-utils";

interface TwoFactorVerifyStepProps {
	totpUri: string;
	isPending: boolean;
	error?: string | null;
	onSubmit: (code: string) => void;
	onCancel: () => void;
	onClearError?: () => void;
}

export function TwoFactorVerifyStep({ totpUri, isPending, error, onSubmit, onCancel, onClearError }: TwoFactorVerifyStepProps) {
	const [code, setCode] = useState("");

	const setupSecret = (() => {
		try {
			return new URL(totpUri).searchParams.get("secret");
		} catch {
			return null;
		}
	})();

	const handleSubmit = (e: React.SubmitEvent) => {
		e.preventDefault();
		if (!code || isPending) return;

		onSubmit(code);
	};

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-4 py-2">
			<Card padding="compact" className="flex flex-col items-center gap-3">
				<div className="text-muted-foreground flex items-center gap-2 text-xs font-medium">
					<QrCode className="text-primary size-4" />
					<span>{m.user_scan_qr()}</span>
				</div>

				<div className="rounded-xl bg-white p-3">
					<QrSvg value={totpUri} size={176} marginSize={0} label={m.user_scan_qr()} />
				</div>

				{setupSecret && (
					<div className="flex w-full items-center gap-2">
						<Input readOnly value={setupSecret} font="mono" aria-label={m.auth_copy_totp_key()} />
						<Button
							type="button"
							size="icon-sm"
							variant="outline"
							aria-label={m.user_copy_totp_key()}
							onClick={() => {
								detach(copyToClipboard(setupSecret, m.auth_copy_totp_key()));
							}}
						>
							<Copy className="size-4" />
						</Button>
					</div>
				)}

				<Button
					tone="muted"
					type="button"
					variant="ghost"
					size="sm"
					onClick={() => {
						detach(copyToClipboard(totpUri, m.auth_copy_totp_uri()));
					}}
				>
					{m.admin_2fa_copy_config_key()}
				</Button>
			</Card>

			<div className="flex flex-col gap-2">
				<label htmlFor="2fa-verify-code" className="text-muted-foreground text-sm font-semibold">
					{m.auth_two_factor_verify_code_label()}
				</label>
				<Input
					id="2fa-verify-code"
					name="otp"
					type="text"
					inputMode="numeric"
					pattern="[0-9]*"
					autoComplete="one-time-code"
					required
					maxLength={6}
					placeholder={m.auth_two_factor_code_placeholder()}
					value={code}
					aria-invalid={Boolean(error)}
					aria-describedby={error ? "2fa-verify-code-error" : undefined}
					onChange={(e) => {
						setCode(e.target.value.replace(/\D/g, ""));
						onClearError?.();
					}}
					font="mono"
					className="text-center"
				/>
				{error && <FieldError id="2fa-verify-code-error">{error}</FieldError>}
			</div>

			<div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
				<Button type="button" variant="ghost" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<Button type="submit" disabled={isPending || code.length !== 6}>
					{isPending ? m.common_verifying() : m.user_verify_and_enable()}
				</Button>
			</div>
		</form>
	);
}
