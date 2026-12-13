import { Plus, Save } from "lucide-react";
import { type SyntheticEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { detach } from "@/lib/detach";
import { AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

export interface PluginRepositoryValues {
	name: string;
	url: string;
	token?: string;
}

interface PluginRepositoryFormProps {
	initial?: { name: string; url: string };
	onSubmit: (values: PluginRepositoryValues) => Promise<void>;
	onCancel?: () => void;
	isBusy: boolean;
}

// Module scope keeps the try/finally out of the compiled component graph.
async function submitRepository(
	onSubmit: PluginRepositoryFormProps["onSubmit"],
	values: PluginRepositoryValues,
	resetFields: () => void,
	settle: () => void,
): Promise<void> {
	try {
		await onSubmit(values);
		resetFields();
	} finally {
		settle();
	}
}

/** Add/edit fields for one catalog manifest. The token is write-only: leaving it blank keeps the stored one. */
export function PluginRepositoryForm({ initial, onSubmit, onCancel, isBusy }: PluginRepositoryFormProps) {
	const [name, setName] = useState(initial?.name ?? "");
	const [url, setUrl] = useState(initial?.url ?? "");
	const [token, setToken] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	const canSubmit = name.trim().length > 0 && url.trim().length > 8 && !isBusy && !isSubmitting;
	const SubmitIcon = initial ? Save : Plus;

	const handleSubmit = (event: SyntheticEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!canSubmit) return;

		setIsSubmitting(true);
		detach(() =>
			submitRepository(
				onSubmit,
				{
					name: name.trim(),
					url: url.trim(),
					...(token.trim() ? { token: token.trim() } : {}),
				},
				() => {
					setName("");
					setUrl("");
					setToken("");
				},
				() => setIsSubmitting(false),
			),
		);
	};

	return (
		<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
			<div className="flex flex-col gap-2">
				<Label htmlFor="plugin-repo-name">{m.admin_plugins_repositories_name_label()}</Label>
				<Input
					id="plugin-repo-name"
					value={name}
					onChange={(event) => setName(event.target.value)}
					placeholder={m.admin_plugins_repositories_name_placeholder()}
				/>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="plugin-repo-url">{m.admin_plugins_repositories_url_label()}</Label>
				<Input
					id="plugin-repo-url"
					value={url}
					onChange={(event) => setUrl(event.target.value)}
					placeholder="https://example.com/reelvault-catalog.json"
					font="mono"
				/>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="plugin-repo-token">{m.admin_plugins_repositories_token_label()}</Label>
				<Input
					id="plugin-repo-token"
					type="password"
					autoComplete="off"
					value={token}
					onChange={(event) => setToken(event.target.value)}
					placeholder={m.admin_plugins_repositories_token_placeholder()}
					font="mono"
				/>
				<p className="text-muted-foreground text-xs">{m.admin_plugins_repositories_token_hint()}</p>
			</div>

			<AdminStickyActions>
				{onCancel !== undefined && (
					<Button type="button" variant="outline" onClick={onCancel}>
						{m.common_cancel()}
					</Button>
				)}
				<Button type="submit" disabled={!canSubmit}>
					{isSubmitting ? <Spinner size="sm" /> : <SubmitIcon className="size-3.5" />}
					{initial ? m.common_save() : m.admin_plugins_repositories_add()}
				</Button>
			</AdminStickyActions>
		</form>
	);
}
