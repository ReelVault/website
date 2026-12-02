import { useQuickConnectGenerate } from "@/client/hooks/use-auth";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { CopyIcon } from "@/components/copy-icon";
import { QrCode } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { useCopyToClipboard } from "@/utils/clipboard-utils";
import { toast } from "@/utils/toast-facade";
import { QuickConnectCountdown } from "../components/quick-connect-countdown";

export interface GeneratedCodeState {
	code: string;
	expiresAt: number;
}

interface QuickConnectGeneratedCodeProps {
	generated: GeneratedCodeState;
	/** The code ran out: the wizard goes back to the step that makes a new one. */
	onExpire: () => void;
	/** A fresh code replaced the current one. */
	onReplace: (next: GeneratedCodeState) => void;
}

/** Step 3 for another device: the code, its QR, a countdown and copy/new-code actions. */
export function QuickConnectGeneratedCode({ generated, onExpire, onReplace }: QuickConnectGeneratedCodeProps) {
	const generateMutation = useQuickConnectGenerate();
	const { hasCopied, copy, reset } = useCopyToClipboard();

	const handleNewCode = () => {
		if (generateMutation.isPending) return;

		generateMutation.mutate(undefined, {
			onSuccess: (res) => {
				reset();
				onReplace({ code: res.code, expiresAt: Date.now() + res.expiresIn * 1000 });
				toast.success(m.auth_login_code_generated());
			},
			onError: (error) => {
				toast.error(getSdkErrorMessage(error));
			},
		});
	};

	const copyCode = async () => {
		try {
			await copy(generated.code, m.auth_quick_connect_code());
			toast.success(m.auth_code_copied());
		} catch (error) {
			console.error("Clipboard copy failed", error);
		}
	};

	return (
		<>
			<p className="text-muted-foreground text-center text-base leading-relaxed">{m.auth_quick_connect_explain()}</p>
			<Card variant="accent" padding="roomy" className="items-center gap-4 text-center">
				<span className="text-muted-foreground text-sm font-semibold">{m.auth_code_valid_for()}</span>
				<div className="text-primary flex items-center gap-2 font-mono text-4xl font-black tracking-widest sm:text-5xl">
					{generated.code}
				</div>
				<div className="flex justify-center rounded-2xl bg-white p-3">
					<QrCode
						value={`${typeof window !== "undefined" ? window.location.origin : ""}/quick-connect?redeem=${generated.code}`}
						size={176}
					/>
				</div>
				<QuickConnectCountdown expiresAt={generated.expiresAt} onExpire={onExpire} gapClass="gap-2" className="text-sm" />

				<div className="mt-1 flex w-full flex-col gap-3 sm:flex-row">
					<Button type="button" variant="outline" size="xl" className="flex-1" onClick={() => detach(copyCode())}>
						<CopyIcon copied={hasCopied} className="size-5" />
						{hasCopied ? m.auth_copied_word() : m.auth_copy_code()}
					</Button>
					<Button type="button" variant="ghost" size="lg" onClick={handleNewCode} disabled={generateMutation.isPending}>
						{m.auth_new_code()}
					</Button>
				</div>
			</Card>
		</>
	);
}
