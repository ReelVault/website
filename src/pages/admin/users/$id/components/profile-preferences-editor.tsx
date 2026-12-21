import { useState } from "react";

import { useAdminUserProfilePreferences } from "@/client/hooks/use-admin-user-profiles";
import { AppErrorState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { GeneralPreferencesGrid } from "@/components/profile-preferences/general-preferences-grid";
import { ProfilePreferenceFields } from "@/components/profile-preferences/profile-preference-fields";
import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { diffPreferences, EMPTY_PREFERENCES, type ProfilePreferencesState, toPreferencesState } from "@/types/profile-preferences";

export function ProfilePreferencesEditor({ userId, profileId }: { userId: string; profileId: string }) {
	const { preferences, isLoading, error, refetch, updatePreferences, isSaving, resetPreferences, isResetting } =
		useAdminUserProfilePreferences(userId, profileId);
	const [state, setState] = useState<ProfilePreferencesState>(EMPTY_PREFERENCES);

	const [syncedPreferences, setSyncedPreferences] = useState<typeof preferences>();
	if (preferences !== syncedPreferences) {
		setSyncedPreferences(preferences);
		if (preferences) setState(toPreferencesState(preferences));
	}

	const updateState = (patch: Partial<ProfilePreferencesState>) => {
		setState((current) => ({ ...current, ...patch }));
	};

	const isBusy = isSaving || isResetting;
	const hasChanges = preferences !== undefined && Object.keys(diffPreferences(state, preferences)).length > 0;

	// Delta-only save: values the profile did not override keep inheriting the
	// admin-configured defaults. While either write is in flight the other
	// action is refused here too — disabling the buttons alone would not stop
	// a form submit from the keyboard.
	const handleSubmit = async () => {
		if (!preferences || isBusy || !hasChanges) return;

		await updatePreferences(diffPreferences(state, preferences));
	};

	const handleReset = async () => {
		if (isBusy) return;

		await resetPreferences();
	};

	if (isLoading) {
		return <p className="text-muted-foreground text-sm">{m.admin_users_loading_prefs()}</p>;
	}

	if (error && preferences === undefined) {
		return <AppErrorState title={m.admin_users_failed_to_fetch_prefs()} error={error} onRetry={() => detach(refetch())} />;
	}

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				detach(handleSubmit);
			}}
			className="flex flex-col gap-6"
		>
			<GeneralPreferencesGrid preferences={state} onChange={updateState} />
			<ProfilePreferenceFields preferences={state} onChange={updateState} />
			<div className="flex gap-2">
				<AsyncButton
					type="submit"
					isPending={isSaving}
					disabled={isResetting || !hasChanges}
					pendingLabel={m.user_saving_prefs()}
					className="min-h-10 w-fit gap-2"
				>
					{m.admin_users_save_prefs()}
				</AsyncButton>
				<AsyncButton
					type="button"
					isPending={isResetting}
					disabled={isSaving}
					pendingLabel={m.common_restoring()}
					onClick={() => detach(handleReset)}
					variant="outline"
					className="min-h-10 w-fit gap-2"
				>
					{m.admin_settings_restore_default()}
				</AsyncButton>
			</div>
		</form>
	);
}
