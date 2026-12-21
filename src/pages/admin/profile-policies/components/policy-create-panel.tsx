import type { CreateProfilePolicy, ProfilePolicyTemplate } from "@reelvault/sdk";
import { Plus } from "lucide-react";
import { useState } from "react";

import { AsyncButton } from "@/components/async-button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";

import { templateName } from "../profile-policy-rules.utils";

const EMPTY_TEMPLATE = "empty";

/** A new policy starts empty or from a built-in template; every rule stays editable afterwards. */
export function PolicyCreatePanel({
	templates,
	onCreate,
	isCreating,
}: {
	templates: readonly ProfilePolicyTemplate[];
	onCreate: (body: CreateProfilePolicy) => Promise<unknown>;
	isCreating: boolean;
}) {
	const [name, setName] = useState("");
	const [templateId, setTemplateId] = useState(EMPTY_TEMPLATE);
	const template = templates.find((candidate) => candidate.id === templateId);
	const resolvedName = name.trim() || (template ? templateName(template) : "");

	const create = async () => {
		await onCreate({ name: resolvedName, ...(template ? { rules: template.rules } : {}) });
		setName("");
		setTemplateId(EMPTY_TEMPLATE);
	};

	return (
		<form
			className="flex flex-col gap-4 sm:flex-row sm:items-end"
			onSubmit={(event) => {
				event.preventDefault();
				if (resolvedName) detach(create());
			}}
		>
			<Field className="sm:w-64">
				<FieldLabel htmlFor="new-policy-template">{m.admin_profile_policies_template()}</FieldLabel>
				<Select
					value={templateId}
					onValueChange={(next) => {
						if (typeof next === "string") setTemplateId(next);
					}}
				>
					<SelectTrigger id="new-policy-template" className="w-full" aria-label={m.admin_profile_policies_template()}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={EMPTY_TEMPLATE}>{m.admin_profile_policies_template_empty()}</SelectItem>
						{templates.map((candidate) => (
							<SelectItem key={candidate.id} value={candidate.id}>
								{templateName(candidate)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</Field>
			<Field className="sm:flex-1">
				<FieldLabel htmlFor="new-policy-name">{m.admin_profile_policies_name()}</FieldLabel>
				<Input
					id="new-policy-name"
					value={name}
					maxLength={60}
					placeholder={template ? templateName(template) : m.admin_profile_policies_name_placeholder()}
					onChange={(event) => setName(event.target.value)}
				/>
			</Field>
			<AsyncButton type="submit" isPending={isCreating} pendingLabel={m.common_saving_dots()} disabled={!resolvedName}>
				<Plus className="size-4" />
				{m.admin_profile_policies_create()}
			</AsyncButton>
		</form>
	);
}
