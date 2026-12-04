import { formatQuickConnectCode, isCompleteQuickConnectCode } from "@reelvault/sdk/common";
import { useState } from "react";
import { useQuickConnectAuthorize } from "@/client/hooks/use-auth";
import { AsyncButton } from "@/components/async-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { quickConnectRefusalRoute } from "@/pages/auth/quick-connect/quick-connect-link";
import { m } from "@/paraglide/messages";
import { QUICK_CONNECT_INPUT_MAX_LENGTH } from "@/utils/form-utils";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

interface QuickConnectAuthorizeBoxProps {
	/** A code carried in by a link (`#code=`, or the older `?code=`), already validated by the page. */
	initialCode: string;
	user: { name: string };
	/** Redeems a login code on this device. It runs only after the user confirms the sign-in. */
	onRedeem: (code: string) => Promise<void>;
}

/** Approves the code a TV or another signed-out screen shows, logging that device in as the current user. */
export function QuickConnectAuthorizeBox({ initialCode, user, onRedeem }: QuickConnectAuthorizeBoxProps) {
	const authorizeMutation = useQuickConnectAuthorize();
	const [code, setCode] = useState(() => formatQuickConnectCode(initialCode));
	const [isLinked, setIsLinked] = useState(false);
	// A login code the server will not approve. It waits here until the user confirms the sign-in on this device.
	const [loginCode, setLoginCode] = useState<string | null>(null);
	const [isRedeeming, setIsRedeeming] = useState(false);

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (authorizeMutation.isPending || !isCompleteQuickConnectCode(code)) return;

		authorizeMutation.mutate(code, {
			onSuccess: () => {
				toast.success(m.auth_device_linked_success());
				setCode("");
				setIsLinked(true);
			},
			onError: (error) => {
				if (quickConnectRefusalRoute(error) === "redeem") {
					setLoginCode(code);

					return;
				}

				toastError(m.auth_quick_connect_approve_error(), error);
			},
		});
	};

	const confirmLoginCode = async (value: string) => {
		setIsRedeeming(true);
		await onRedeem(value).finally(() => {
			setIsRedeeming(false);
			setLoginCode(null);
		});
	};

	const handleCodeChange = (value: string) => {
		setIsLinked(false);
		setLoginCode(null);
		setCode(formatQuickConnectCode(value));
	};

	return (
		<Card padding="roomy" className="text-center">
			<h2 className="font-heading text-base font-semibold">{m.auth_quick_connect_enter_screen_code()}</h2>

			<form onSubmit={handleSubmit} className="flex flex-1 flex-col items-center justify-center gap-4">
				<Label htmlFor="authorize-device-code" className="sr-only">
					{m.auth_device_code()}
				</Label>
				<InputGroup size="lg" className="w-full">
					<InputGroupInput
						id="authorize-device-code"
						type="text"
						size="lg"
						value={code}
						onChange={(event) => handleCodeChange(event.target.value)}
						placeholder={m.auth_quick_connect_code_placeholder()}
						font="mono"
						maxLength={QUICK_CONNECT_INPUT_MAX_LENGTH}
						autoComplete="off"
						className="text-center"
					/>
				</InputGroup>

				<AsyncButton
					type="submit"
					size="xl"
					className="w-full"
					disabled={!isCompleteQuickConnectCode(code)}
					isPending={authorizeMutation.isPending}
					pendingLabel={m.auth_quick_connect_authorizing()}
				>
					{m.auth_quick_connect_connect_button()}
				</AsyncButton>

				{loginCode !== null && (
					<Alert className="w-full text-left">
						<AlertDescription>{m.auth_quick_connect_redeem_confirm({ account: user.name })}</AlertDescription>
						<div className="flex flex-wrap gap-2">
							<AsyncButton
								type="button"
								size="sm"
								isPending={isRedeeming}
								pendingLabel={m.common_signing_in()}
								onClick={() => detach(confirmLoginCode(loginCode))}
							>
								{m.auth_quick_connect_redeem_confirm_button()}
							</AsyncButton>
							<Button type="button" size="sm" variant="outline" disabled={isRedeeming} onClick={() => setLoginCode(null)}>
								{m.common_cancel()}
							</Button>
						</div>
					</Alert>
				)}

				<span className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs font-medium">
					{m.auth_quick_connect_account({ account: user.name })}
				</span>

				{isLinked && (
					<p role="status" className="text-success text-sm font-semibold">
						{m.auth_device_linked()}
					</p>
				)}
			</form>
		</Card>
	);
}
