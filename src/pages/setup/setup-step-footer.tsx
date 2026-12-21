import { ArrowLeft, ArrowRight } from "lucide-react";

import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

import type { SetupStepId } from "./setup-steps";

export function SetupStepFooter({
	canGoBack,
	isInputStep,
	stepId,
	profileCreated,
	setupPending,
	profilePending,
	updateProfilePending,
	profileLoading,
	label,
	onBack,
	onSkip,
	onContinue,
}: {
	canGoBack: boolean;
	isInputStep: boolean;
	stepId: SetupStepId;
	profileCreated: boolean;
	setupPending: boolean;
	profilePending: boolean;
	updateProfilePending: boolean;
	profileLoading: boolean;
	label: string;
	onBack: () => void;
	onSkip: () => void;
	onContinue: () => void;
}) {
	return (
		<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
			<Button type="button" variant="outline" disabled={!canGoBack || setupPending || profilePending} onClick={onBack}>
				<ArrowLeft className="size-4" /> {m.common_back()}
			</Button>
			{stepId === "profile" && !profileCreated && (
				<Button type="button" variant="ghost" disabled={profilePending} onClick={onSkip}>
					{m.setup_profile_skip()}
				</Button>
			)}
			{isInputStep ? (
				<AsyncButton
					type="submit"
					className="sm:ml-auto"
					isPending={setupPending || profilePending || updateProfilePending || (stepId === "profile" && profileLoading)}
					pendingLabel={m.setup_configuring()}
				>
					{label}
					<ArrowRight className="size-4" />
				</AsyncButton>
			) : (
				<AsyncButton type="button" className="sm:ml-auto" isPending={setupPending} onClick={onContinue}>
					{label}
					<ArrowRight className="size-4" />
				</AsyncButton>
			)}
		</div>
	);
}
