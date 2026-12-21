import { ReelVaultError } from "@reelvault/sdk/client";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";
import { useQueryClient } from "@tanstack/react-query";
import type React from "react";
import { useEffect, useRef, useState } from "react";

import { useCreateProfile, useProfiles, useUpdateProfile } from "@/client/hooks/use-profiles";
import { useCreateAdmin } from "@/client/hooks/use-setup";
import { useIsSetupRequired } from "@/client/hooks/use-setup-status";
import { getSdkFieldErrors } from "@/client/sdk-error-message";
import { authKeys, viewerKeys } from "@/client/utils/query-keys";
import { Logo } from "@/components/logo";
import { SkipLink } from "@/components/skip-link";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { useSpatialNavigation } from "@/lib/use-spatial-navigation";
import { m } from "@/paraglide/messages";

import { SetupLanAccess } from "./components/setup-lan-access";
import { SetupProgress } from "./components/setup-progress";
import { SetupRestoreEntry } from "./components/setup-restore-entry";
import { SetupStepSuccess } from "./components/setup-step-success";
import { SetupGate } from "./setup-gate";
import { isInputStepFor, mutationErrorDescription, primaryActionLabel, type SetupForm, submitProfile, validateStep } from "./setup-helpers";
import { useProfileName } from "./setup-profile-name";
import { clearResumable, readResumableStep, writeResumableStep } from "./setup-resumable";
import { SetupStepFooter } from "./setup-step-footer";
import { SetupStepView } from "./setup-step-view";
import { type SetupStepId, setupStepOrder } from "./setup-steps";

const INITIAL_FORM: SetupForm = { setupToken: "", name: "", email: "", password: "", confirmPassword: "" };

/** Server field paths rendered on each wizard step; only errors for these fields can replace the generic banner. */
const SETUP_STEP_SERVER_FIELDS: Partial<Record<SetupStepId, ReadonlySet<string>>> = {
	token: new Set(["setupToken"]),
	account: new Set(["name", "email", "password", "confirmPassword"]),
};

const SETUP_STEP_LABELS: Record<SetupStepId, () => string> = {
	account: m.setup_step_account,
	confirm: m.setup_step_confirm,
	libraries: m.setup_step_libraries,
	plugins: m.setup_step_plugins,
	profile: m.setup_step_profile,
	token: m.setup_step_token,
};

export default function SetupPage() {
	usePageTitle(m.setup_configure_reelvault());
	// Setup is reachable on a TV browser too (D-pad); desktop/mobile no-op.
	useSpatialNavigation();
	const [currentStep, setCurrentStep] = useState(() => readResumableStep());
	const [isFinished, setIsFinished] = useState(false);
	const [form, setForm] = useState<SetupForm>(INITIAL_FORM);
	const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SetupForm, string>>>({});
	const [profileCreated, setProfileCreated] = useState(false);
	const profileSubmittingRef = useRef(false);
	const {
		isLoading: statusLoading,
		isError: statusError,
		hasData: statusHasData,
		isRequired,
		tokenRequired,
		lanAddresses,
		lanEndpoints,
		discoveryEnabled,
		refetch,
	} = useIsSetupRequired();
	const setupMutation = useCreateAdmin();
	const profileMutation = useCreateProfile();
	const updateProfileMutation = useUpdateProfile();
	const queryClient = useQueryClient();
	// Better Auth creates the account's first profile on sign-up. The wizard edits
	// that profile instead of adding a second one with the same owner.
	const { profiles, isLoading: profilesLoading } = useProfiles(setupMutation.isSuccess || readResumableStep() > 0);
	const { profileName, setProfileName } = useProfileName(profiles);

	const stepOrder = setupStepOrder(tokenRequired);
	const stepIndex = Math.min(currentStep, stepOrder.length - 1);
	const stepId: SetupStepId = stepOrder[stepIndex] ?? "account";
	const isLastStep = stepIndex === stepOrder.length - 1;
	// Once the administrator exists the earlier steps are no longer actionable —
	// allow moving back only within the post-creation steps (never onto "confirm").
	const confirmIndex = stepOrder.indexOf("confirm");
	const canGoBack = stepIndex > 0 && (!setupMutation.isSuccess || stepIndex - 1 > confirmIndex);

	const label = primaryActionLabel(stepId, isLastStep, Boolean(profiles[0]));

	const isInputStep = isInputStepFor(stepId);
	const wizardRef = useRef<HTMLElement | null>(null);
	const previousStepKeyRef = useRef(`${stepId}:${isFinished}`);

	useEffect(() => {
		const stepKey = `${stepId}:${isFinished}`;
		if (previousStepKeyRef.current === stepKey) return;

		previousStepKeyRef.current = stepKey;
		wizardRef.current?.querySelector<HTMLElement>("[data-setup-step-heading]")?.focus();
	}, [stepId, isFinished]);

	const update = (field: keyof SetupForm, value: string) => {
		if (setupMutation.isError) setupMutation.reset();

		setFieldErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
		setForm((current) => ({ ...current, [field]: value }));
	};

	// A stale mutation error must not follow the user across steps — the banner
	// would otherwise pin "server configuration failed" onto unrelated steps.
	const resetMutationError = () => {
		if (setupMutation.isError) setupMutation.reset();
	};

	// Persisted from the post-account steps onward so a refresh mid-wizard
	// resumes instead of hitting the "already done" screen.
	const advance = (index: number) => {
		setCurrentStep(index);
		writeResumableStep(index);
	};

	const submitSetup = async () => {
		if (setupMutation.isPending || profileMutation.isPending || updateProfileMutation.isPending) return;

		const validationErrors = validateStep(stepId, form, profileName, profileCreated, profiles);
		const hasErrors = Object.values(validationErrors).some(Boolean);
		if (hasErrors) {
			setFieldErrors(validationErrors);

			return;
		}

		// The account must exist before the optional library/plugin steps can call
		// the admin API — create it on "confirm" and advance on success.
		if (stepId === "confirm") {
			try {
				await setupMutation.mutateAsync({
					...form,
					name: form.name.trim(),
					email: form.email.trim(),
					setupToken: form.setupToken.trim(),
				});
			} catch (error) {
				const serverErrors = getSdkFieldErrors(error);
				const tokenStep = stepOrder.indexOf("token");
				const tokenInvalid = error instanceof ReelVaultError && error.code === ERROR_CODES.authSetupTokenInvalid;
				if ((serverErrors.setupToken || tokenInvalid) && tokenStep >= 0) {
					advance(tokenStep);
				} else if (serverErrors.name || serverErrors.email || serverErrors.password || serverErrors.confirmPassword) {
					advance(stepOrder.indexOf("account"));
				}

				return;
			}
			// The sign-up response set the admin session cookie; drop any stale
			// "signed out" cache entry so the /dashboard auth guard refetches.
			queryClient.removeQueries({ queryKey: authKeys.me() });
			queryClient.removeQueries({ queryKey: viewerKeys.all });
			advance(stepIndex + 1);

			return;
		}

		if (stepId === "profile") {
			// `profileCreated` also prevents a second POST if the user goes back and
			// forwards, or submits twice before the mutation settles.
			if (!(profileCreated || profileSubmittingRef.current)) {
				await submitProfile({
					submittingRef: profileSubmittingRef,
					queryClient,
					profiles,
					profileName,
					fallbackName: form.name,
					createProfile: (value) => profileMutation.mutateAsync(value),
					updateProfile: (value) => updateProfileMutation.mutateAsync(value),
					onCreated: () => setProfileCreated(true),
				});
			}
			advance(stepIndex + 1);

			return;
		}

		if (isLastStep) {
			clearResumable();
			setIsFinished(true);

			return;
		}

		advance(stepIndex + 1);
	};

	// Non-async wrapper: React event handlers must return void; failures surface
	// through setupMutation state (isError) and the detached logger.
	const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		detach(submitSetup());
	};

	const handleBack = () => {
		resetMutationError();
		advance(stepIndex - 1);
	};

	const handleSkip = () => advance(stepIndex + 1);

	const footer = (
		<SetupStepFooter
			canGoBack={canGoBack}
			isInputStep={isInputStep}
			stepId={stepId}
			profileCreated={profileCreated}
			setupPending={setupMutation.isPending}
			profilePending={profileMutation.isPending}
			updateProfilePending={updateProfileMutation.isPending}
			profileLoading={profilesLoading}
			label={label}
			onBack={handleBack}
			onSkip={handleSkip}
			onContinue={() => detach(submitSetup())}
		/>
	);

	const renderStep = () => {
		if (isFinished) return <SetupStepSuccess />;

		const setupServerErrors = getSdkFieldErrors(setupMutation.error);
		const profileServerErrors = getSdkFieldErrors(profileMutation.error ?? updateProfileMutation.error);
		const mergedFieldErrors = { ...setupServerErrors, ...profileServerErrors, ...fieldErrors };
		const setupErrorFields = Object.keys(setupServerErrors);
		const displayedSetupFields = SETUP_STEP_SERVER_FIELDS[stepId];
		const hasOnlyDisplayedSetupErrors =
			setupErrorFields.length > 0 &&
			displayedSetupFields !== undefined &&
			setupErrorFields.every((field) => displayedSetupFields.has(field));

		return (
			<SetupStepView
				stepId={stepId}
				isInputStep={isInputStep}
				form={form}
				fieldErrors={mergedFieldErrors}
				setupIsError={setupMutation.isError && !hasOnlyDisplayedSetupErrors}
				setupErrorDescription={mutationErrorDescription(setupMutation, tokenRequired)}
				profileIsError={(profileMutation.isError || updateProfileMutation.isError) && !profileServerErrors.name}
				profileError={profileMutation.error ?? updateProfileMutation.error}
				tokenRequired={tokenRequired}
				profileName={profileName}
				profiles={profiles}
				onUpdate={update}
				onProfileNameChange={(value) => {
					setProfileName(value);
					setFieldErrors((current) => ({ ...current, name: undefined }));
				}}
				onSubmitForm={handleSubmit}
				footer={footer}
			/>
		);
	};

	const hasVisibleStepHeading = isFinished || stepId === "profile" || stepId === "libraries" || stepId === "plugins";

	return (
		<SetupGate
			statusLoading={statusLoading}
			statusError={statusError}
			statusHasData={statusHasData}
			isRequired={isRequired}
			setupSuccess={setupMutation.isSuccess}
			onRetry={() => {
				detach(refetch());
			}}
		>
			<SkipLink />
			<main id="main-content" tabIndex={-1} ref={wizardRef} className="bg-background min-h-svh px-4 py-8 sm:py-12">
				<div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
					<div className="flex justify-center">
						<Logo className="w-48" />
					</div>
					<section className="border-border bg-card flex flex-col gap-8 rounded-lg border p-6 sm:p-8">
						<header className="flex flex-col gap-2">
							<p className="text-primary text-xs font-medium">{m.setup_first_run()}</p>
							<h1 className="text-3xl font-semibold tracking-tight">{m.setup_configure_reelvault()}</h1>
							<p className="text-muted-foreground text-sm">{m.setup_steps_desc()}</p>
						</header>

						{!(setupMutation.isSuccess || isFinished) && (
							<SetupRestoreEntry
								tokenRequired={tokenRequired}
								setupToken={form.setupToken}
								onSetupTokenChange={(value) => {
									setForm((current) => ({ ...current, setupToken: value }));
									setFieldErrors((current) => (current.setupToken ? { ...current, setupToken: undefined } : current));
								}}
							/>
						)}

						{(lanEndpoints.length > 0 || lanAddresses.length > 0) && (
							<SetupLanAccess addresses={lanAddresses} endpoints={lanEndpoints} discoveryEnabled={discoveryEnabled} />
						)}

						<SetupProgress labels={stepOrder.map((id) => SETUP_STEP_LABELS[id]())} current={stepIndex} isSuccess={isFinished} />

						{!hasVisibleStepHeading && (
							<h2 data-setup-step-heading tabIndex={-1} className="sr-only">
								{SETUP_STEP_LABELS[stepId]()}
							</h2>
						)}
						{renderStep()}
					</section>
				</div>
			</main>
		</SetupGate>
	);
}
