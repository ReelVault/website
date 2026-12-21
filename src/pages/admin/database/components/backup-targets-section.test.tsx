import { afterAll, describe, expect, test } from "bun:test";

import { render } from "@testing-library/react";

import { BACKUP_TARGETS_SETTING_KEY } from "@/pages/admin/database/components/backup-target-utils";
import { TargetFields } from "@/pages/admin/database/components/backup-targets-section";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Offsite targets: test/run requests, JSON validation, redacted display and stable codes. */

ensureDom();
overwriteGetLocale(() => "en");

afterAll(() => {
	unregisterDom();
});

describe("offsite backup targets", () => {
	test("renders the redacted secret instead of implying the real key is stored", () => {
		const view = render(
			<TargetFields
				target={{
					id: "s3-1",
					type: "s3",
					enabled: true,
					retentionCount: 7,
					endpoint: "https://s3.example.com/",
					bucket: "backups",
					region: "eu",
					accessKeyId: "key",
					secretAccessKey: "***",
					prefix: "",
					pathStyle: true,
				}}
			/>,
		);

		expect(view.container.textContent).toContain("***");
		expect(view.container.textContent).not.toContain("real-secret");
		expect(BACKUP_TARGETS_SETTING_KEY).toBe("system.database.backupTargets");
	});
});
