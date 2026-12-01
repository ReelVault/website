import { ShieldUser } from "lucide-react";
import { useAdminProfilePolicies } from "@/client/hooks/use-admin-profile-policies";
import { AppEmptyState, AppErrorState } from "@/components/app-states";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminPageHeader, AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { PolicyCard } from "./components/policy-card";
import { PolicyCreatePanel } from "./components/policy-create-panel";

const SKELETON_KEYS = ["1", "2"] as const;

/**
 * Administrator-defined profile policies. The editor is built from the rule
 * definitions the server sends, so core and plugin rules look the same.
 */
export default function AdminProfilePoliciesPage() {
	const { policiesQuery, rulesQuery, templatesQuery, ratingsQuery, createMutation, updateMutation, deleteMutation } =
		useAdminProfilePolicies();
	const policies = policiesQuery.data ?? [];
	const rules = rulesQuery.data ?? [];
	const failed = policiesQuery.isError || rulesQuery.isError;

	return (
		<div className="flex flex-col gap-6">
			<AdminPageHeader
				icon={ShieldUser}
				eyebrow={m.admin_sidebar_administration()}
				title={m.admin_profile_policies_heading()}
				description={m.admin_profile_policies_description()}
				count={policies.length}
			/>

			<AdminSection title={m.admin_profile_policies_new()} description={m.admin_profile_policies_new_description()}>
				<PolicyCreatePanel
					templates={templatesQuery.data ?? []}
					onCreate={(body) => createMutation.mutateAsync(body)}
					isCreating={createMutation.isPending}
				/>
			</AdminSection>

			{failed && (
				<AppErrorState
					title={m.admin_profile_policies_heading()}
					onRetry={() => detach(() => Promise.all([policiesQuery.refetch(), rulesQuery.refetch()]))}
				/>
			)}
			{!failed && (policiesQuery.isPending || rulesQuery.isPending) && (
				<div className="flex flex-col gap-3">
					{SKELETON_KEYS.map((key) => (
						<Skeleton key={key} className="h-48 w-full" />
					))}
				</div>
			)}
			{!failed && policiesQuery.isSuccess && rulesQuery.isSuccess && policies.length === 0 && (
				<AppEmptyState title={m.admin_profile_policies_empty()} description={m.admin_profile_policies_empty_description()} />
			)}
			{!failed &&
				rulesQuery.isSuccess &&
				policies.map((policy) => (
					<PolicyCard
						key={policy.id}
						policy={policy}
						rules={rules}
						ratings={ratingsQuery.data}
						onSave={(body) => updateMutation.mutateAsync({ id: policy.id, body })}
						onDelete={() => deleteMutation.mutateAsync(policy.id)}
						isSaving={updateMutation.isPending && updateMutation.variables.id === policy.id}
					/>
				))}
		</div>
	);
}
