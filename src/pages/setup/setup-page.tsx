import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type React from "react";
import { useRef, useState } from "react";
import { profilesQueryOptions, useCreateProfile, useProfiles, useUpdateProfile } from "@/client/hooks/use-profiles";
import { useCreateAdmin } from "@/client/hooks/use-setup";
import { useIsSetupRequired } from "@/client/hooks/use-setup-status";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { authKeys, viewerKeys } from "@/client/utils/query-keys";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { SetupProgress } from "./components/setup-progress";
import { SetupStepAccount } from "./components/setup-step-account";
import { SetupStepLibraries } from "./components/setup-step-libraries";
import { SetupStepPlugins } from "./components/setup-step-plugins";
import { SetupStepProfile } from "./components/setup-step-profile";
import { SetupStepSuccess } from "./components/setup-step-success";
import { SetupStepSummary } from "./components/setup-step-summary";
import { SetupStepToken } from "./components/setup-step-token";
import { type SetupStepId, setupStepOrder } from "./setup-steps";

interface SetupForm {
	setupToken: string;
	name: string;
	email: string;
	password: string;
	confirmPassword: string;
}

const SETUP_STEP_LABELS: Record<SetupStepId, () => string> = {
	account: m.setup_step_account,
	confirm: m.setup_step_confirm,
	libraries: m.setup_step_libraries,
	plugins: m.setup_step_plugins,
	profile: m.setup_step_profile,
	token: m.setup_step_token,
};

const INITIAL_FORM: SetupForm = { setupToken: "", name: "", email: "", password: "", confirmPassword: "" };

/**
 * Wizard steps are component state, so a refresh after the admin account was
 * created (required flips to false) would otherwise lock the remaining optional
 * steps behind the "already done" screen. The index survives in sessionStorage —
 * per-tab, like the setup-complete flag in the root guard — and is cleared once
 * the wizard finishes.
 */
const SETUP_RESUMABLE_KEY = "reelvault:setup:resumable";

function readResumableStep(): number {
	if (typeof window === "undefined") return 0;

	try {
		const parsed = Number.parseInt(window.sessionStorage.getItem(SETUP_RESUMABLE_KEY) ?? "", 10);

		return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
	} catch {
		return 0;
	}
}

function writeResumableStep(step: number): void {
	if (typeof window === "undefined") return;

	try {
		window.sessionStorage.setItem(SETUP_RESUMABLE_KEY, String(step));
	} catch {
		// Privacy mode may reject storage — resume silently degrades.
	}
}

function clearResumable(): void {
	if (typeof window === "undefined") return;

	try {
		window.sessionStorage.removeItem(SETUP_RESUMABLE_KEY);
	} catch {
		// Ignore — same as write.
	}
}

export default function SetupPage() {
	usePageTitle(m.setup_configure_reelvault());
	const [currentStep, setCurrentStep] = useState(() => readResumableStep());
	const [isFinished, setIsFinished] = useState(false);
	const [form, setForm] = useState<SetupForm>(INITIAL_FORM);
	const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SetupForm, string>>>({});
	const [profileName, setProfileName] = useState("");
	const [profileKids, setProfileKids] = useState(false);
	const [profileCreated, setProfileCreated] = useState(false);
	const profileSubmittingRef = useRef(false);
	const { isLoading: statusLoading, isError: statusError, isRequired, tokenRequired, refetch } = useIsSetupRequired();
	const setupMutation = useCreateAdmin();
	const profileMutation = useCreateProfile();
	const updateProfileMutation = useUpdateProfile();
	const queryClient = useQueryClient();
	// Better Auth creates the account's first profile on sign-up. The wizard edits
	// that profile instead of adding a second one with the same owner.
	const { profiles, isLoading: profilesLoading } = useProfiles(setupMutation.isSuccess || readResumableStep() > 0);

	// The auto-created profile already carries the account name; show that value
	// instead of asking the user to retype a second profile name from scratch.
	const [lastProfiles, setLastProfiles] = useState(profiles);
	if (profiles !== lastProfiles) {
		setLastProfiles(profiles);
		const first = profiles[0];
		if (first && profileName === "") {
			setProfileName(first.name);
			setProfileKids(first.kids);
		}
	}

	const stepOrder = setupStepOrder(tokenRequired);
	const stepIndex = Math.min(currentStep, stepOrder.length - 1);
	const stepId: SetupStepId = stepOrder[stepIndex] ?? "account";
	const isLastStep = stepIndex === stepOrder.length - 1;
	// Once the administrator exists the earlier steps are no longer actionable —
	// allow moving back only within the post-creation steps (never onto "confirm").
	const confirmIndex = stepOrder.indexOf("confirm");
	const canGoBack = stepIndex > 0 && (!setupMutation.isSuccess || stepIndex - 1 > confirmIndex);

	const primaryActionLabel = (): string => {
		if (stepId === "confirm") return m.app_create_account();

		if (stepId === "profile") return profiles[0] ? m.setup_profile_save() : m.setup_profile_create();

		if (isLastStep) return m.setup_finish();

		return m.common_next();
	};

	// The admin-backed steps render outside the wizard form: their dialogs live
	// in React portals, and a portal's `submit` bubbles through the React tree
	// into the outer form, which would skip the step on every library creation.
	const isInputStep = stepId === "token" || stepId === "account" || stepId === "confirm" || stepId === "profile";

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

	const validateStep = () => {
		const errors: Partial<Record<keyof SetupForm, string>> = {};

		if (stepId === "token" && !form.setupToken.trim()) {
			errors.setupToken = m.setup_token_required();
		}

		if (stepId === "account") {
			if (!form.name.trim()) errors.name = m.setup_name_required();

			if (!form.email.trim()) errors.email = m.setup_email_required();

			if (form.password.length < 8) errors.password = m.setup_password_min_length();

			if (form.password !== form.confirmPassword) errors.confirmPassword = m.setup_passwords_must_match();
		}

		if (stepId === "profile" && !profileCreated && !profileName.trim() && !profiles[0] && !form.name.trim()) {
			errors.name = m.setup_profile_name_required();
		}

		return errors;
	};

	// Persisted from the post-account steps onward so a refresh mid-wizard
	// resumes instead of hitting the "already done" screen.
	const advance = (index: number) => {
		setCurrentStep(index);
		writeResumableStep(index);
	};

	const submitSetup = async () => {
		if (setupMutation.isPending || profileMutation.isPending || updateProfileMutation.isPending) return;

		const validationErrors = validateStep();
		const hasErrors = Object.values(validationErrors).some(Boolean);
		if (hasErrors) {
			setFieldErrors(validationErrors);

			return;
		}

		// The account must exist before the optional library/plugin steps can call
		// the admin API — create it on "confirm" and advance on success.
		if (stepId === "confirm") {
			await setupMutation.mutateAsync({
				...form,
				name: form.name.trim(),
				email: form.email.trim(),
				setupToken: form.setupToken.trim(),
			});
			// The sign-up response set the admin session cookie; drop any stale
			// "signed out" cache entry so the /dashboard auth guard refetches.
			queryClient.removeQueries({ queryKey: authKeys.me() });
			queryClient.removeQueries({ queryKey: viewerKeys.bootstrap() });
			advance(stepIndex + 1);

			return;
		}

		if (stepId === "profile") {
			// The profiles hook invalidates /me and the viewer bootstrap on success,
			// so the new profile is visible to the rest of the app without a reload.
			// `profileCreated` also prevents a second POST if the user goes back and
			// forwards, or submits twice before the mutation settles.
			if (!(profileCreated || profileSubmittingRef.current)) {
				profileSubmittingRef.current = true;
				try {
					const loaded = await queryClient.query({ ...profilesQueryOptions(), staleTime: "static" });
					const existing = loaded[0] ?? profiles[0];
					const typedName = profileName.trim();
					const name = typedName === "" ? (existing?.name ?? form.name.trim()) : typedName;
					if (existing) {
						await updateProfileMutation.mutateAsync({ id: existing.id, data: { name, kids: profileKids } });
					} else {
						await profileMutation.mutateAsync({ name, kids: profileKids });
					}
					setProfileCreated(true);
				} finally {
					profileSubmittingRef.current = false;
				}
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

	const mutationErrorDescription = (): string => {
		if (setupMutation.isError) {
			return getSdkErrorMessage(setupMutation.error) ?? (tokenRequired ? m.setup_check_token_hint() : m.setup_review_details_hint());
		}

		return tokenRequired ? m.setup_check_token_hint() : m.setup_review_details_hint();
	};

	const stepFooter = (
		<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
			<Button
				type="button"
				variant="outline"
				disabled={!canGoBack || setupMutation.isPending || profileMutation.isPending}
				onClick={() => {
					resetMutationError();
					advance(stepIndex - 1);
				}}
			>
				<ArrowLeft className="size-4" /> {m.common_back()}
			</Button>
			{stepId === "profile" && !profileCreated && (
				<Button type="button" variant="ghost" disabled={profileMutation.isPending} onClick={() => advance(stepIndex + 1)}>
					{m.setup_profile_skip()}
				</Button>
			)}
			{isInputStep ? (
				<AsyncButton
					type="submit"
					className="sm:ml-auto"
					isPending={
						setupMutation.isPending ||
						profileMutation.isPending ||
						updateProfileMutation.isPending ||
						(stepId === "profile" && profilesLoading)
					}
					pendingLabel={m.setup_configuring()}
				>
					{primaryActionLabel()}
					<ArrowRight className="size-4" />
				</AsyncButton>
			) : (
				<AsyncButton type="button" className="sm:ml-auto" isPending={setupMutation.isPending} onClick={() => detach(submitSetup())}>
					{primaryActionLabel()}
					<ArrowRight className="size-4" />
				</AsyncButton>
			)}
		</div>
	);

	const renderStep = () => {
		if (isFinished) return <SetupStepSuccess />;

		if (isInputStep) {
			return (
				<form onSubmit={handleSubmit} noValidate className="flex flex-col gap-8">
					{setupMutation.isError && <AppErrorState title={m.setup_failed_to_configure()} description={mutationErrorDescription()} />}

					{(profileMutation.isError || updateProfileMutation.isError) && (
						<AppErrorState title={m.auth_failed_to_create_profile_short()} error={profileMutation.error ?? updateProfileMutation.error} />
					)}

					{stepId === "token" && (
						<SetupStepToken value={form.setupToken} onChange={(val) => update("setupToken", val)} error={fieldErrors.setupToken} />
					)}

					{stepId === "account" && (
						<SetupStepAccount
							name={form.name}
							email={form.email}
							password={form.password}
							confirmPassword={form.confirmPassword}
							errors={fieldErrors}
							onUpdate={update}
						/>
					)}

					{stepId === "confirm" && (
						<SetupStepSummary showToken={tokenRequired} setupToken={form.setupToken} name={form.name} email={form.email} />
					)}

					{stepId === "profile" && (
						<SetupStepProfile
							name={profileName.trim() === "" ? (profiles[0]?.name ?? form.name) : profileName}
							kids={profileKids}
							error={fieldErrors.name}
							onNameChange={(value) => {
								setProfileName(value);
								setFieldErrors((current) => ({ ...current, name: undefined }));
							}}
							onKidsChange={setProfileKids}
						/>
					)}

					{stepFooter}
				</form>
			);
		}

		return (
			<div className="flex flex-col gap-8">
				{stepId === "plugins" && <SetupStepPlugins />}

				{stepId === "libraries" && <SetupStepLibraries />}

				{stepFooter}
			</div>
		);
	};

	if (statusLoading) return <AppLoadingState label={m.setup_checking_config()} className="min-h-svh" />;

	if (statusError) {
		return (
			<div className="bg-background flex min-h-svh items-center justify-center px-4">
				<AppErrorState
					title={m.setup_check_config_failed()}
					onRetry={() => {
						detach(refetch());
					}}
					className="max-w-md"
				/>
			</div>
		);
	}

	if (!(isRequired || setupMutation.isSuccess || readResumableStep() > 0)) {
		return (
			<div className="bg-background flex min-h-svh items-center justify-center px-4">
				<div className="border-border bg-card flex max-w-md flex-col items-center gap-4 rounded-lg border p-6 text-center">
					<h1 className="text-xl font-semibold">{m.setup_already_done()}</h1>
					<p className="text-muted-foreground text-sm">{m.setup_already_done_desc()}</p>
					<Button nativeButton={false} render={<Link to="/auth/login" />}>
						{m.setup_go_to_login()}
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="bg-background min-h-svh px-4 py-8 sm:py-12">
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

					<SetupProgress labels={stepOrder.map((id) => SETUP_STEP_LABELS[id]())} current={stepIndex} isSuccess={isFinished} />

					{renderStep()}
				</section>
			</div>
		</div>
	);
}
