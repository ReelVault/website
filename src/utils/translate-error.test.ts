import { afterEach, describe, expect, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { translateByKey, translateCode, translateError } from "@/utils/translate-error";

// Deterministic locale: without this, the first message call walks the strategy
// chain, which under a DOM-shimmed test run touches window.localStorage.
overwriteGetLocale(() => "en");

const PASSWORD_LENGTH_PATTERN = /8|128/;

/** Codes the v1.3.0 changelog says show their own message; each must translate instead of falling back to the raw code. */
const V13_CODES = [
	"auth.email_registered",
	"auth.invalid_email",
	"auth.user_banned",
	"downloads.disabled",
	"downloads.in_progress",
	"downloads.no_media_file",
	"downloads.not_retryable",
	"downloads.queue_full",
	"downloads.quota_exceeded",
	"downloads.season_exceeds_quota",
	"media.probe_failed",
	"plugin.registration_limit.routes",
	"scan_reason_probe_failed",
] as const;

describe("codes named in the v1.3.0 changelog", () => {
	for (const code of V13_CODES) {
		test(`${code} shows its own message`, () => {
			expect(translateByKey(code)).not.toBe(code);
		});
	}

	test("a stream limit names the limit", () => {
		expect(translateByKey("stream.limit_reached", { limit: 3 })).toContain("3");
	});

	test("a throttled session start names the wait", () => {
		expect(translateByKey("stream.creation_throttled", { retryAfterSeconds: 7 })).toContain("7");
	});

	test("a rejected account request says the server rejected it", () => {
		expect(translateByKey("auth.request_rejected")).toBe("The server rejected this request.");
	});

	test("a list query error says what to do: reload the list, or change the sort or the filter", () => {
		expect(translateByKey("validation.invalid_cursor")).toBe("The page cursor is no longer valid. Reload the list.");
		expect(translateByKey("validation.cursor_not_supported")).toBe("This sort order does not support cursor paging.");
		expect(translateByKey("validation.filter_too_many_values", { max: 500 })).toContain("500");
	});
});

describe("curation scan reasons", () => {
	// Every literal in the SDK's CurationReasonSchema (sdk/common/admin-curation.ts):
	// the curation UI renders them through `scan_reason_${reason}`, and an unknown
	// reason would show the raw code, so each one must translate.
	const REASONS = ["recognition_failed", "type_mismatch", "no_metadata_match", "probe_failed", "suspect_match", "decode_errors"] as const;

	for (const reason of REASONS) {
		test(`scan_reason_${reason} shows its own message`, () => {
			const code = `scan_reason_${reason}`;

			expect(translateByKey(code)).not.toBe(code);
			expect(translateByKey(code).trim()).not.toBe("");
		});
	}
});

describe("admin error codes", () => {
	const ADMIN_CODES = [
		"admin.audit.export_too_large",
		"admin.backup_not_found",
		"admin.curation.decode_errors",
		"admin.curation.no_metadata_match",
		"admin.curation.recognition_failed",
		"admin.curation.suspect_match",
		"admin.curation.type_mismatch",
		"admin.diagnostics.build_failed",
		"admin.invalid_backup_name",
		"admin.last_admin_protected",
		"admin.log_path_invalid",
		"admin.metadata.orphan_purge_in_progress",
		"admin.metadata.refresh_batch_too_large",
		"admin.metadata.refresh_empty",
		"admin.metadata.refresh_in_progress",
		"admin.metadata.refresh_not_created",
		"admin.plugin.uninstall_confirmation_required",
		"admin.plugin.update_empty",
		"admin.self_delete_forbidden",
		"admin.self_demotion_forbidden",
		"admin.session_idle_invalid",
		"admin.session_lifetime_invalid",
		"admin.session_revoke.failed",
		"admin.session_revoke.no_targets",
		"admin.session_revoke.self_excluded",
		"admin.session_revoke.too_many_targets",
		"admin.session_revoke.user_not_found",
		"admin.user_email_conflict",
	] as const;

	for (const code of ADMIN_CODES) {
		test(`${code} has a translated message`, () => {
			expect(translateByKey(code)).not.toBe(code);
			expect(translateByKey(code).trim()).not.toBe("");
		});
	}

	test("confirmation and restore codes explain what to do instead of a raw code", () => {
		expect(translateByKey("maintenance.confirmation_required")).toContain("confirmation");
		expect(translateByKey("maintenance.invalid_token")).toContain("confirmation");
		expect(translateByKey("maintenance.token_expired")).toContain("expired");
		expect(translateByKey("maintenance.token_state_changed")).toContain("plan");
		expect(translateByKey("maintenance.token_wrong_actor")).toContain("administrator");
		expect(translateByKey("database.restore_remap_conflict")).toContain("mappings");
		expect(translateByKey("database.restore_remap_failed")).toContain("mappings");
		expect(translateByKey("auth.setup_token_invalid")).toContain("SETUP_TOKEN");
		expect(translateByKey("database.schema_newer", { unknownTags: "m001, m002" })).toContain("m001, m002");
		expect(translateByKey("plugin.config_invalid", { field: "apiKey" })).toContain("apiKey");
		expect(translateByKey("plugin.config_invalid")).toBe("This value is required or invalid.");
	});
});

describe("server-owned action reasons", () => {
	const REASONS = [
		"permission.denied",
		"user.self",
		"user.last_admin",
		"plugin.pinned",
		"plugin.disabled",
		"plugin.incompatible",
		"update.active_streams",
		"update.no_update",
		"update.cancel_unavailable",
		"download.cancel_unavailable",
		"download.not_retryable",
	] as const;

	for (const reason of REASONS) {
		test(`${reason} shows a translated explanation`, () => {
			expect(translateByKey(reason)).not.toBe(reason);
		});
	}
});

describe("translateByKey", () => {
	test("translates a known server error code (dots normalized to underscores)", () => {
		const translated = translateByKey("profile.pin_invalid");
		expect(translated).not.toBe("profile.pin_invalid");
		expect(translated.toLowerCase()).toContain("pin");
	});

	test("translates the profile switch refusal codes", () => {
		expect(translateByKey("profile.switch_locked")).not.toBe("profile.switch_locked");
		expect(translateByKey("profile.pin_required")).not.toBe("profile.pin_required");
	});

	test("a profile policy rule refusal names the rule key", () => {
		expect(translateByKey("profile_policy.rule_unknown", { key: "plugin.bedtime.limit" })).toBe(
			"The policy uses a rule the server does not know: plugin.bedtime.limit.",
		);
	});

	test("translates bare category fallback codes", () => {
		expect(translateByKey("not_found")).not.toBe("not_found");
		expect(translateByKey("validation")).not.toBe("validation");
	});

	test("weak_password names the common-password refusal instead of the length limit", () => {
		const common = translateByKey("auth.weak_password", { reason: "common" });
		const length = translateByKey("auth.weak_password");
		expect(common).toBe("This password is too common or has been breached. Choose a different password.");
		expect(common).not.toMatch(PASSWORD_LENGTH_PATTERN);
		expect(length).toContain("8");
		expect(translateByKey("auth.weak_password", { reason: "future_reason" })).toBe(length);
	});

	test("translates path-mapping and backup-target reasons instead of printing the server code", () => {
		expect(translateByKey("database.restore_invalid_path_mapping", { reason: "not_absolute", path: "/movies" })).toBe(
			"Invalid path mapping at /movies: the path must be absolute.",
		);
		expect(translateByKey("database.restore_invalid_path_mapping", { reason: "traversal", path: "/old/../movies" })).toContain(
			"parent-directory",
		);
		expect(translateByKey("database.restore_invalid_path_mapping", { reason: "collision", path: "/new" })).toBe(
			"Invalid path mapping: two entries point to /new.",
		);
		expect(translateByKey("database.restore_invalid_path_mapping", { reason: "overlap", path: "/old/movies" })).toContain("overlap");
		expect(translateByKey("backup.target_invalid", { reason: "plain_http_endpoint", endpoint: "http://s3.example" })).toBe(
			"S3 backup endpoint http://s3.example uses plain HTTP on a public host. Use HTTPS or a local-network address.",
		);
		expect(translateByKey("backup.target_invalid", { reason: "other" })).toBe("The backup target configuration is invalid.");
	});

	test("translates media audit reason codes with the values the server sends", () => {
		expect(translateByKey("year_mismatch", { recognizedYear: 2001, assignedYear: 2003, diff: 2 })).toBe(
			"Year mismatch: file says 2001, metadata says 2003 (2 years apart).",
		);
		expect(translateByKey("sequel_mismatch", { recognizedTitle: "Alien", assignedTitle: "Aliens" })).toBe(
			"Part mismatch: file recognized as “Alien”, assigned to “Aliens”.",
		);
	});

	test("new plugin capability refusals show their own messages", () => {
		expect(translateByKey("plugin.contributions_mismatch")).toBe("The plugin registered a contribution that does not match its manifest.");
		expect(translateByKey("plugin.http.host_not_declared", { host: "api.example" })).toBe(
			"The plugin tried to reach api.example, which its manifest does not declare.",
		);
		expect(translateByKey("plugin.http.rate_limited")).toBe("The plugin has exceeded its HTTP request quota.");
		expect(translateByKey("plugin.storage_quota_exceeded", { maxBytes: 1024 })).toContain("1024");
		expect(translateByKey("plugin.hook_rejected")).toBe("A plugin refused this action.");
		expect(translateByKey("plugin.operation_rejected")).toBe("A plugin stopped this action.");
		expect(translateByKey("stream.plugin_denied", { reason: "after_curfew" })).toBe("Playback was denied by a plugin (after_curfew).");
		expect(translateByKey("plugin.profile_policy_profile_forbidden")).toBe("This plugin request cannot read another profile's policy.");
	});

	test("falls back to the code when a parameterised message arrives without its values", () => {
		expect(translateByKey("rate_limit_exceeded")).toBe("rate_limit_exceeded");
	});

	test("translates live-activity warning codes", () => {
		// Regression: these arrive as warning `code`s from the server and used to
		// render literally ("admin.live_active_streams") because the catalog index
		// had no entry for them.
		expect(translateByKey("admin.live_active_streams", { viewers: "Alice" })).toContain("Alice");
		expect(translateByKey("admin.live_no_streams")).not.toBe("admin.live_no_streams");
	});

	test("translates the database backup failure code", () => {
		expect(translateByKey("database.backup_failed")).toContain("backup");
	});

	test("translates the reasons a playback session can end with, and keeps a free-text reason", () => {
		expect(translateByKey("inactivity-timeout")).toContain("inactivity");
		expect(translateByKey("admin.terminated")).toContain("administrator");
		expect(translateByKey("client-release-all")).toContain("remote control");
		expect(translateByKey("maintenance window tonight")).toBe("maintenance window tonight");
	});

	test("returns raw code for codes outside the dynamic subset", () => {
		expect(translateByKey("totally_unknown_code")).toBe("totally_unknown_code");
	});

	test("is stable for empty and dotted unknown codes", () => {
		expect(translateByKey("")).toBe("");
		expect(translateByKey("a.b.c")).toBe("a.b.c");
	});
});

describe("translateError", () => {
	test("prefers catalog translation over Error.message", () => {
		const error = Object.assign(new Error("HTTP 403: Forbidden"), { code: "profile.pin_invalid" });
		const message = translateError(error, "fallback");
		expect(message).not.toBe("fallback");
		expect(message.toLowerCase()).toContain("pin");
	});

	test("falls back to the translated fallback when the code is unknown, never to the raw error text", () => {
		const error = Object.assign(new Error("HTTP 418: Teapot"), { code: "teapot.brewing_failed" });
		expect(translateError(error, "fallback")).toBe("fallback");
	});

	test("falls back to the translated fallback when there is no code, never to Error.message", () => {
		expect(translateError(new Error("boom"), "fallback")).toBe("fallback");
	});

	test("returns fallback for non-error values", () => {
		expect(translateError(null, "fallback")).toBe("fallback");
		expect(translateError("string error", "fallback")).toBe("fallback");
	});
});

describe("parameterized server codes", () => {
	test("interpolates the parameters a code carries", () => {
		const translated = translateByKey("plugin.catalog_entry_invalid", { index: 2, field: "homepage" });
		expect(translated).toContain("2");
		expect(translated).toContain("homepage");
	});

	test("falls back to the caller's text when a parameter is missing", () => {
		// A code can arrive without its parameters (a stored plugin error); a sentence with blanks is worse than the fallback.
		expect(translateCode("plugin.catalog_entry_invalid", "fallback")).toBe("fallback");
		expect(translateCode("plugin.catalog_entry_invalid", "fallback", { index: 2 })).toBe("fallback");
	});
});

describe("route budget overrides", () => {
	test("a refusal with only malformed entries names only those", () => {
		const text = translateByKey("network.rate_limit_override_invalid", { malformed: "admin-analytics=abc", untunable: "" });

		expect(text).toBe("Route budget overrides need name=max pairs. Malformed: admin-analytics=abc.");
	});

	test("a refusal with only routes that cannot be tuned names only those", () => {
		const text = translateByKey("network.rate_limit_override_invalid", { malformed: "", untunable: "login" });

		expect(text).toBe("Only read-only admin routes accept a budget override. Not tunable: login.");
	});

	test("a refusal with both lists names both", () => {
		const text = translateByKey("network.rate_limit_override_invalid", { malformed: "bogus", untunable: "login" });

		expect(text).toBe("Route budget overrides need name=max pairs for tunable routes. Malformed: bogus. Not tunable: login.");
	});

	test("a refusal without its lists never shows a sentence with blanks", () => {
		expect(translateByKey("network.rate_limit_override_invalid")).not.toContain("Malformed:");
	});
});

/** Each server refusal the website maps, with the English and Polish text the message catalogues hold. */
const REFUSALS: Array<[code: string, en: string, pl: string]> = [
	[
		"quick_connect.code_requires_authorize",
		"This is a TV pairing code. Approve it from a signed-in device.",
		"To kod parowania telewizora. Zatwierdź go na zalogowanym urządzeniu.",
	],
	[
		"quick_connect.code_requires_redeem",
		"This is a login code. Enter it on the device that needs to sign in.",
		"To kod logowania. Wpisz go na urządzeniu, które ma się zalogować.",
	],
	["cast.disabled", "Casting is turned off on this server.", "Przesyłanie na urządzenia jest wyłączone na tym serwerze."],
	[
		"cast.link_expired",
		"This cast link has expired. Start casting again.",
		"Ten link przesyłania wygasł. Rozpocznij przesyłanie ponownie.",
	],
	["cast.link_invalid", "This cast link is not valid.", "Ten link przesyłania jest nieprawidłowy."],
	["cast.link_mismatch", "This cast link does not match this playback.", "Ten link przesyłania nie pasuje do tego odtwarzania."],
	["notifications.push_disabled", "Push notifications are turned off on this server.", "Powiadomienia push są wyłączone na tym serwerze."],
	[
		"update.contract_mismatch",
		"The server and web UI releases speak different API contracts, so they cannot be installed together.",
		"Wydania serwera i interfejsu WWW mają różne kontrakty API, więc nie można ich zainstalować razem.",
	],
	[
		"update.install_rollback_failed",
		"The update failed, and restoring the previous files failed too. Check the server before trying again.",
		"Aktualizacja się nie powiodła, a przywrócenie poprzednich plików też się nie udało. Sprawdź serwer przed kolejną próbą.",
	],
];

describe("server refusals in both locales", () => {
	afterEach(() => {
		overwriteGetLocale(() => "en");
	});

	test.each(REFUSALS)("%s has its English message", (code, en) => {
		overwriteGetLocale(() => "en");

		expect(translateByKey(code)).toBe(en);
	});

	test.each(REFUSALS)("%s has its Polish message", (code, _en, pl) => {
		overwriteGetLocale(() => "pl");

		expect(translateByKey(code)).toBe(pl);
	});
});
