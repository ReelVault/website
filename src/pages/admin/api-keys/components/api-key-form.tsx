import type { ApiKey, ApiKeyScope, CreateApiKeyRequest, UpdateApiKeyRequest } from "@reelvault/sdk";
import { useForm } from "@tanstack/react-form";
import { KeyRound, Save } from "lucide-react";
import type { ReactNode } from "react";

import { AsyncButton } from "@/components/async-button";
import { FormValidationHint } from "@/components/form-validation-hint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNativeValidationHint } from "@/hooks/use-native-validation-hint";
import { detach } from "@/lib/detach";
import { AdminFormSection, AdminStickyActions } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";

interface CreateValues {
	name: string;
	scope: ApiKeyScope;
	expiresInDays: string;
}

interface EditValues {
	name: string;
	neverExpires: boolean;
	expiresInDays: string;
}

const CREATE_DEFAULTS: CreateValues = { name: "", scope: "read_only", expiresInDays: "" };

function scopeLabel(scope: ApiKeyScope): string {
	return scope === "full" ? m.admin_api_keys_scope_full() : m.admin_api_keys_scope_read_only();
}

function DetailsFields({ children }: { children: ReactNode }) {
	return (
		<AdminFormSection title={m.admin_api_keys_form_details_title()} icon={KeyRound}>
			{children}
		</AdminFormSection>
	);
}

/** Creates a key; the caller shows the returned secret inline once. */
export function CreateApiKeyForm({
	onCreate,
	onCancel,
	isPending,
}: {
	onCreate: (input: CreateApiKeyRequest) => Promise<unknown>;
	onCancel: () => void;
	isPending: boolean;
}) {
	const { hint, formProps } = useNativeValidationHint();
	const form = useForm({
		defaultValues: { ...CREATE_DEFAULTS },
		onSubmit: async ({ value }) => {
			if (!value.name.trim()) return;

			await onCreate({
				name: value.name.trim(),
				scope: value.scope,
				expiresAtDays: value.expiresInDays ? Number(value.expiresInDays) : undefined,
			});
		},
	});

	return (
		<form
			className="flex min-w-0 flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault();
				detach(form.handleSubmit());
			}}
			{...formProps}
		>
			<FormValidationHint hint={hint} />
			<DetailsFields>
				<form.Field name="name">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="api-key-name">{m.admin_api_keys_name_label()}</Label>
							<Input
								id="api-key-name"
								value={field.state.value}
								onChange={(event) => field.handleChange(event.target.value)}
								maxLength={100}
							/>
						</div>
					)}
				</form.Field>
				<form.Field name="scope">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<FieldLabel>{m.admin_api_keys_scope_label()}</FieldLabel>
							<Select
								value={field.state.value}
								onValueChange={(value) => {
									if (value === "read_only" || value === "full") field.handleChange(value);
								}}
							>
								<SelectTrigger aria-label={m.admin_api_keys_scope_label()}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="read_only">{m.admin_api_keys_scope_read_only()}</SelectItem>
									<SelectItem value="full">{m.admin_api_keys_scope_full()}</SelectItem>
								</SelectContent>
							</Select>
						</div>
					)}
				</form.Field>
				<form.Field name="expiresInDays">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="api-key-expiry">{m.admin_api_keys_expiry_label()}</Label>
							<Input
								id="api-key-expiry"
								type="number"
								min={1}
								max={3650}
								placeholder={m.admin_api_keys_expiry_placeholder()}
								value={field.state.value}
								onChange={(event) => field.handleChange(event.target.value)}
							/>
						</div>
					)}
				</form.Field>
			</DetailsFields>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<form.Subscribe selector={(state) => !state.values.name.trim()}>
					{(invalid) => (
						<AsyncButton type="submit" isPending={isPending} pendingLabel={m.common_saving()} disabled={invalid} className="gap-2">
							<KeyRound className="size-4" />
							{m.admin_api_keys_create()}
						</AsyncButton>
					)}
				</form.Subscribe>
			</AdminStickyActions>
		</form>
	);
}

/** Edits name and expiry; the server owns the scope and the secret. */
export function EditApiKeyForm({
	apiKey,
	onSave,
	onCancel,
	isPending,
}: {
	apiKey: ApiKey;
	onSave: (body: UpdateApiKeyRequest) => Promise<unknown>;
	onCancel: () => void;
	isPending: boolean;
}) {
	const { hint, formProps } = useNativeValidationHint();
	const defaults: EditValues = { name: apiKey.name, neverExpires: apiKey.expiresAt === null, expiresInDays: "" };
	const form = useForm({
		defaultValues: defaults,
		onSubmit: async ({ value }) => {
			if (!value.name.trim()) return;

			const body: UpdateApiKeyRequest = { name: value.name.trim() };
			if (value.neverExpires) body.expiresAtDays = null;
			else if (value.expiresInDays) body.expiresAtDays = Number(value.expiresInDays);

			await onSave(body);
		},
	});

	return (
		<form
			className="flex min-w-0 flex-col gap-5"
			onSubmit={(event) => {
				event.preventDefault();
				detach(form.handleSubmit());
			}}
			{...formProps}
		>
			<FormValidationHint hint={hint} />
			<DetailsFields>
				<form.Field name="name">
					{(field) => (
						<div className="flex flex-col gap-1.5">
							<Label htmlFor="api-key-edit-name">{m.admin_api_keys_name_label()}</Label>
							<Input
								id="api-key-edit-name"
								value={field.state.value}
								onChange={(event) => field.handleChange(event.target.value)}
								maxLength={100}
							/>
						</div>
					)}
				</form.Field>
				<div className="flex flex-col gap-1.5">
					<FieldLabel>{m.admin_api_keys_scope_label()}</FieldLabel>
					<div className="flex flex-wrap items-center gap-2">
						<Badge variant={apiKey.scope === "full" ? "destructive" : "secondary"} font="mono">
							{scopeLabel(apiKey.scope)}
						</Badge>
						<span className="text-muted-foreground text-xs">{m.admin_api_keys_edit_scope_note()}</span>
					</div>
				</div>
				<form.Field name="neverExpires">
					{(field) => (
						<label className="flex cursor-pointer items-center gap-2 text-sm">
							<input
								type="checkbox"
								className="accent-primary size-4"
								checked={field.state.value}
								onChange={(event) => field.handleChange(event.target.checked)}
							/>
							{m.admin_api_keys_never_expires()}
						</label>
					)}
				</form.Field>
				<form.Subscribe selector={(state) => state.values.neverExpires}>
					{(neverExpires) =>
						neverExpires ? null : (
							<form.Field name="expiresInDays">
								{(field) => (
									<div className="flex flex-col gap-1.5">
										<Label htmlFor="api-key-edit-expiry">{m.admin_api_keys_expiry_label()}</Label>
										<Input
											id="api-key-edit-expiry"
											type="number"
											min={1}
											max={3650}
											placeholder={m.admin_api_keys_edit_expiry_placeholder()}
											value={field.state.value}
											onChange={(event) => field.handleChange(event.target.value)}
										/>
									</div>
								)}
							</form.Field>
						)
					}
				</form.Subscribe>
			</DetailsFields>

			<AdminStickyActions>
				<Button type="button" variant="outline" onClick={onCancel}>
					{m.common_cancel()}
				</Button>
				<form.Subscribe selector={(state) => !state.values.name.trim()}>
					{(invalid) => (
						<AsyncButton type="submit" isPending={isPending} pendingLabel={m.common_saving()} disabled={invalid} className="gap-2">
							<Save className="size-4" />
							{m.common_save()}
						</AsyncButton>
					)}
				</form.Subscribe>
			</AdminStickyActions>
		</form>
	);
}
