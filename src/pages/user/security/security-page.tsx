import { useCurrentUser } from "@/client/hooks/use-current-profile";
import { AppLoadingState } from "@/components/app-states";
import { m } from "@/paraglide/messages";

import { UserPageHeader } from "../components/user-ui";
import { PasswordSection } from "./sections/password-section";
import { TwoFactorSection } from "./sections/two-factor-section";

export default function UserSecurityPage() {
	const { user, isLoading } = useCurrentUser();

	return (
		<div className="flex flex-col gap-10">
			<UserPageHeader title={m.user_security()} description={m.user_security_description()} />

			{isLoading ? (
				<AppLoadingState label={m.user_loading_security()} className="min-h-64" />
			) : (
				<div className="grid gap-6 2xl:grid-cols-2">
					<PasswordSection />

					<TwoFactorSection twoFactorEnabled={user?.twoFactorEnabled === true} />
				</div>
			)}
		</div>
	);
}
