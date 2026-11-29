import { Button } from "@/components/ui/button";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { copyToClipboard } from "@/utils/clipboard-utils";

/** Inline, one-time reveal of a created or rotated secret — never a modal. */
export function ApiKeySecretPanel({ secret, title, onDone }: { secret: string; title: string; onDone: () => void }) {
	return (
		<AdminSection title={title} description={m.admin_api_keys_created_warning()}>
			<section
				className="border-border bg-muted/40 rounded-xl border p-3 font-mono text-xs break-all"
				aria-label={m.admin_api_keys_secret_label()}
			>
				{secret}
			</section>
			<div className="flex flex-wrap items-center gap-2">
				<Button type="button" onClick={() => detach(copyToClipboard(secret, m.admin_api_keys_secret_label()))}>
					{m.common_copy()}
				</Button>
				<Button type="button" variant="outline" onClick={onDone}>
					{m.common_done()}
				</Button>
			</div>
		</AdminSection>
	);
}
