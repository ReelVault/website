import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Tv } from "lucide-react";
import { useState } from "react";
import { useQuickConnectGenerate } from "@/client/hooks/use-auth";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { AsyncButton } from "@/components/async-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { QuickConnectAuthorizeBox } from "./sections/quick-connect-authorize-box";
import { type GeneratedCodeState, QuickConnectGeneratedCode } from "./sections/quick-connect-generated-code";

type Method = "tv" | "other";

/**
 * Signed-in quick connect as a wizard. "Connect a TV" goes through a code entry (step 2).
 * "Sign in another device" makes its code on "Dalej" and shows the QR on the last step (step 3).
 */
export function QuickConnectCard() {
	// 1 = choose, 2 = enter the TV code, 3 = result. A device choice never reaches step 2.
	const [step, setStep] = useState<1 | 2 | 3>(1);
	const [method, setMethod] = useState<Method | null>(null);
	const [generated, setGenerated] = useState<GeneratedCodeState | null>(null);
	const generateMutation = useQuickConnectGenerate();

	const startOver = () => {
		setMethod(null);
		setGenerated(null);
		setStep(1);
	};

	// "Dalej" for the device path: the code is made here, so the QR appears on step 3 right after the click.
	const generateOtherDeviceCode = () => {
		if (generateMutation.isPending) return;

		generateMutation.mutate(undefined, {
			onSuccess: (res) => {
				setGenerated({ code: res.code, expiresAt: Date.now() + res.expiresIn * 1000 });
				setStep(3);
				toast.success(m.auth_login_code_generated());
			},
			onError: (error) => {
				toast.error(getSdkErrorMessage(error));
			},
		});
	};

	const stepLabels = [m.auth_quick_connect_step_choose(), m.auth_quick_connect_step_connect(), m.auth_quick_connect_step_done()];

	return (
		<section className="flex flex-col gap-8">
			<header className="flex flex-col gap-3">
				<h1 className="cinema-title">{m.auth_device_quick_connect()}</h1>
				<p className="cinema-copy">{m.auth_connect_tv_hint()}</p>
			</header>

			<Card variant="subtle" padding="roomy" className="flex flex-col gap-8">
				<ol className="grid grid-cols-3 gap-3">
					{stepLabels.map((label, index) => {
						const number = index + 1;

						return (
							<li key={label} className="flex flex-col gap-2" aria-current={number === step ? "step" : undefined}>
								<span className={cn("h-2 rounded-full", number <= step ? "bg-primary" : "bg-muted")} />
								<span className={cn("text-sm", number === step ? "text-primary font-semibold" : "text-muted-foreground")}>{label}</span>
							</li>
						);
					})}
				</ol>

				{step === 1 && (
					<div className="flex flex-col gap-6">
						<div className="flex flex-col gap-2">
							<h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{m.auth_quick_connect_choose_title()}</h2>
							<p className="text-muted-foreground text-base leading-relaxed">{m.auth_quick_connect_choose_hint()}</p>
						</div>

						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<MethodOption
								selected={method === "tv"}
								disabled={generateMutation.isPending}
								icon={<Tv className="size-6" aria-hidden="true" />}
								title={m.auth_quick_connect_tv_option_title()}
								hint={m.auth_quick_connect_tv_option_hint()}
								onSelect={() => setMethod("tv")}
							/>
							<MethodOption
								selected={method === "other"}
								disabled={generateMutation.isPending}
								icon={<KeyRound className="size-6" aria-hidden="true" />}
								title={m.auth_quick_connect_other_option_title()}
								hint={m.auth_quick_connect_other_option_hint()}
								onSelect={() => setMethod("other")}
							/>
						</div>

						{method !== null && (
							<div className="flex justify-end">
								<AsyncButton
									type="button"
									size="xl"
									isPending={method === "other" && generateMutation.isPending}
									pendingLabel={m.common_processing()}
									onClick={method === "tv" ? () => setStep(2) : generateOtherDeviceCode}
								>
									{m.common_next()}
									<ArrowRight className="size-4" aria-hidden="true" />
								</AsyncButton>
							</div>
						)}
					</div>
				)}

				{step === 2 && method === "tv" && (
					<>
						<QuickConnectAuthorizeBox onAuthorized={() => setStep(3)} />
						<div className="flex justify-start">
							<Button type="button" variant="ghost" size="lg" onClick={() => setStep(1)}>
								<ArrowLeft className="size-4" aria-hidden="true" />
								{m.common_back()}
							</Button>
						</div>
					</>
				)}

				{step === 3 && method === "tv" && (
					<div className="flex flex-col items-center gap-5 text-center">
						<CheckCircle2 className="text-primary size-16" aria-hidden="true" />
						<h2 className="font-heading text-2xl font-bold sm:text-3xl">{m.auth_device_linked()}</h2>
						<p className="text-muted-foreground text-base leading-relaxed">{m.auth_second_device_notice()}</p>
						<Link to="/">
							<Button size="xl">{m.auth_go_to_library()}</Button>
						</Link>
					</div>
				)}

				{step === 3 && method === "other" && generated !== null && (
					<QuickConnectGeneratedCode generated={generated} onExpire={startOver} onReplace={setGenerated} />
				)}

				{step === 3 && (
					<div className="flex justify-start">
						<Button type="button" variant="ghost" size="lg" onClick={startOver}>
							{m.auth_quick_connect_start_over()}
						</Button>
					</div>
				)}
			</Card>
		</section>
	);
}

function MethodOption({
	selected,
	disabled,
	icon,
	title,
	hint,
	onSelect,
}: {
	selected: boolean;
	disabled: boolean;
	icon: React.ReactNode;
	title: string;
	hint: string;
	onSelect: () => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={selected}
			disabled={disabled}
			onClick={onSelect}
			className={cn(
				"flex flex-col gap-4 rounded-2xl border-2 p-6 text-left transition-colors disabled:opacity-60",
				selected ? "border-primary bg-primary/10" : "border-border hover:border-primary/50",
			)}
		>
			<span className="bg-primary/15 text-primary flex size-12 items-center justify-center rounded-xl">{icon}</span>
			<span className="flex flex-col gap-1.5">
				<span className="text-xl font-bold">{title}</span>
				<span className="text-muted-foreground text-base leading-relaxed">{hint}</span>
			</span>
		</button>
	);
}
