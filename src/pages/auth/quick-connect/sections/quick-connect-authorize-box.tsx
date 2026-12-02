import { KeyRound, Sparkles, Tv } from "lucide-react";
import { useState } from "react";
import { useQuickConnectAuthorize } from "@/client/hooks/use-auth";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { Field, FieldDescription, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { m } from "@/paraglide/messages";
import { formatQuickConnectCode, isCompleteQuickConnectCode, QUICK_CONNECT_INPUT_MAX_LENGTH } from "@/utils/form-utils";
import { toast } from "@/utils/toast-facade";
import { QuickConnectOptionHeader } from "../components/quick-connect-option-header";

interface QuickConnectAuthorizeBoxProps {
	/** Called once the TV has been linked, so the wizard can move to its done step. */
	onAuthorized: () => void;
}

export function QuickConnectAuthorizeBox({ onAuthorized }: QuickConnectAuthorizeBoxProps) {
	const authorizeMutation = useQuickConnectAuthorize();
	const [authorizeCode, setAuthorizeCode] = useState("");

	const handleAuthorizeCodeChange = (value: string) => {
		setAuthorizeCode(formatQuickConnectCode(value));
	};

	const handleAuthorize = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (authorizeMutation.isPending || !authorizeCode.trim()) return;

		authorizeMutation.mutate(authorizeCode.trim(), {
			onSuccess: () => {
				toast.success(m.auth_device_linked_success());
				setAuthorizeCode("");
				onAuthorized();
			},
			onError: (error) => {
				toast.error(getSdkErrorMessage(error));
			},
		});
	};

	return (
		<form onSubmit={handleAuthorize} className="flex flex-col gap-6">
			<QuickConnectOptionHeader
				icon={<Tv className="size-5" aria-hidden="true" />}
				title={m.auth_quick_connect_tv_option_title()}
				hint={m.auth_quick_connect_tv_option_hint()}
			/>

			<FieldGroup>
				<Field>
					<Label htmlFor="authorize-device-code">{m.auth_device_code()}</Label>
					<InputGroup size="lg">
						<InputGroupAddon>
							<KeyRound className="size-5" aria-hidden="true" />
						</InputGroupAddon>
						<InputGroupInput
							id="authorize-device-code"
							type="text"
							size="lg"
							value={authorizeCode}
							onChange={(e) => handleAuthorizeCodeChange(e.target.value)}
							placeholder={m.auth_quick_connect_code_placeholder()}
							font="mono"
							maxLength={QUICK_CONNECT_INPUT_MAX_LENGTH}
						/>
					</InputGroup>
					<FieldDescription>{m.auth_enter_login_code()}</FieldDescription>
				</Field>
			</FieldGroup>

			<AsyncButton
				type="submit"
				size="xl"
				className="w-full"
				disabled={!isCompleteQuickConnectCode(authorizeCode)}
				isPending={authorizeMutation.isPending}
				pendingLabel={m.admin_metadata_linking()}
			>
				<Sparkles className="size-4" aria-hidden="true" />
				{m.auth_connect_device()}
			</AsyncButton>
		</form>
	);
}
