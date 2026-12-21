import { detach } from "@/lib/detach";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";

import { NEXT_ROLE, type UserRole } from "./user-role";

interface AccountUpdate {
	role?: UserRole;
	banned?: boolean;
	banReason?: string | null;
}

/** The account an action applies to, and how to save a change to it. The update hook toasts `failureMessage` on error. */
interface AccountTarget {
	user: { name: string; role: UserRole };
	update: (body: AccountUpdate, failureMessage: string) => Promise<unknown>;
}

/** The users list and a user's page run the same account actions with the same messages. */
export async function unblockAccount({ user, update }: AccountTarget): Promise<void> {
	try {
		await update({ banned: false, banReason: null }, m.admin_users_failed_to_unblock());
		toast.success(m.admin_users_account_unblocked_named({ name: user.name }));
	} catch {
		// The update hook reports the failure.
	}
}

/** Blocks the account with an undo in the toast; resolves to whether the block was saved. */
export async function blockAccount({ user, update }: AccountTarget, reason: string | null): Promise<boolean> {
	try {
		await update({ banned: true, banReason: reason }, m.admin_users_failed_to_block());
	} catch {
		// The update hook reports the failure.

		return false;
	}

	toast.success(m.admin_users_account_blocked_named({ name: user.name }), {
		duration: 8000,
		action: {
			label: m.common_undo(),
			onClick: () => {
				detach(async () => {
					try {
						await update({ banned: false, banReason: null }, m.admin_users_failed_to_lift_block());
						toast.success(m.admin_users_block_lifted({ name: user.name }));
					} catch {
						// The update hook reports the failure.
					}
				});
			},
		},
	});

	return true;
}

export async function toggleAccountRole({ user, update }: AccountTarget): Promise<void> {
	const nextRole = NEXT_ROLE[user.role];
	try {
		await update({ role: nextRole }, m.admin_users_failed_to_change_role());
		toast.success(
			nextRole === "user" ? m.admin_users_admin_revoked_named({ name: user.name }) : m.admin_users_admin_granted_named({ name: user.name }),
		);
	} catch {
		// The update hook reports the failure.
	}
}
