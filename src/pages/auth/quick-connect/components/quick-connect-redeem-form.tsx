import { formatQuickConnectCode, isCompleteQuickConnectCode } from "@reelvault/sdk/common/quick-connect";
import { ArrowRight, KeyRound } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { QUICK_CONNECT_INPUT_MAX_LENGTH } from "@/utils/form-utils";

/** Code entry + switch action, shared by the login and quick-connect routes. */
export function QuickConnectRedeemForm({
	initialCode = "",
	onRedeem,
	isPending,
	error,
	errorTitle,
	description,
	onSwitchToPair,
	isSwitchPending = false,
	switchLabel,
	switchIcon,
	footer,
	id = "quick-connect-code",
}: {
	initialCode?: string;
	onRedeem: (code: string) => Promise<void> | void;
	isPending: boolean;
	error: Error | null;
	errorTitle: string;
	description?: string;
	onSwitchToPair: () => void;
	isSwitchPending?: boolean;
	switchLabel: string;
	switchIcon: ReactNode;
	footer?: ReactNode;
	id?: string;
}) {
	// A code from a link arrives raw (lowercase, or without the dash); the field shows it formatted, like typed input.
	const [code, setCode] = useState(() => formatQuickConnectCode(initialCode));

	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!isCompleteQuickConnectCode(code) || isPending) return;

		const result = onRedeem(code.trim());
		if (result instanceof Promise) detach(result);
	};

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-6" name="quick-connect-redeem">
			{error !== null && <AppErrorState title={errorTitle} error={error} />}

			<FieldGroup>
				<Field>
					<Label htmlFor={id}>{m.auth_quick_connect_code()}</Label>
					<InputGroup>
						<InputGroupAddon>
							<KeyRound className="size-4" aria-hidden="true" />
						</InputGroupAddon>
						<InputGroupInput
							id={id}
							name="quickConnectCode"
							type="text"
							value={code}
							onChange={(event) => setCode(formatQuickConnectCode(event.target.value))}
							placeholder={m.auth_quick_connect_code_placeholder()}
							font="mono"
							className="text-center"
							maxLength={QUICK_CONNECT_INPUT_MAX_LENGTH}
							autoFocus
						/>
					</InputGroup>
					{description !== undefined && <FieldDescription>{description}</FieldDescription>}
				</Field>
			</FieldGroup>

			<AsyncButton
				type="submit"
				className="w-full rounded-2xl py-5 font-black tracking-widest uppercase"
				isPending={isPending}
				disabled={!isCompleteQuickConnectCode(code)}
				pendingLabel={m.common_signing_in()}
			>
				{m.auth_login_with_code_btn()}
				<ArrowRight data-icon="inline-end" className="size-4" aria-hidden="true" />
			</AsyncButton>

			<Button size="lg" type="button" variant="outline" className="w-full" onClick={onSwitchToPair} disabled={isSwitchPending}>
				{switchIcon}
				{switchLabel}
			</Button>

			{footer}
		</form>
	);
}
