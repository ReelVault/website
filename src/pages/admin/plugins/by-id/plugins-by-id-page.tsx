import type { ActionDecision, PluginAdminStatus, PluginConfigDetails, PluginConfigExport } from "@reelvault/sdk";
import { ERROR_CODES } from "@reelvault/sdk/common/errors.constants";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { Activity, ArrowLeft, Boxes, Download, Eye, RefreshCw, RotateCcw, Save, ShieldCheck, Sliders, Upload } from "lucide-react";
import { type ChangeEvent, lazy, Suspense, useRef, useState } from "react";

import { useAdminPluginConfig } from "@/client/hooks/use-admin-plugin-config";
import { useAdminPlugins } from "@/client/hooks/use-admin-plugins";
import { getSdkErrorMessage } from "@/client/sdk-error-message";
import { AppErrorState, AppLoadingState } from "@/components/app-states";
import { AsyncButton } from "@/components/async-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UnsavedChangesDialog } from "@/components/unsaved-changes-dialog";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { detach } from "@/lib/detach";
import { ActionReasons } from "@/pages/admin/_components/action-decision";
import { actionAllowed } from "@/pages/admin/_components/action-decision.utils";
import { AdminPageHeader, AdminSection, EditorMessage } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { actionReason } from "@/utils/action-utils";
import { saveBlobAsDownload } from "@/utils/download-response";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { validatePluginConfigFields } from "./components/plugin-config-validation";
import { PluginEmptyConfig } from "./components/plugin-empty-config";
import { PluginFieldRenderer } from "./components/plugin-field-renderer";

const LazyPluginTabTriggers = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabTriggers };
});
const LazyPluginTabContents = lazy(async () => {
	const mod = await import("@/plugin-host/tab-host");

	return { default: mod.PluginTabContents };
});

const PLUGIN_SETTINGS_TABS = ["configuration", "consent", "contributions", "operations", "interface"] as const;
type PluginSettingsTab = (typeof PLUGIN_SETTINGS_TABS)[number];
const DEFAULT_PLUGIN_SETTINGS_TAB: PluginSettingsTab = "configuration";

function isPluginSettingsTab(value: string): value is PluginSettingsTab {
	return (PLUGIN_SETTINGS_TABS as readonly string[]).includes(value);
}

// Below-the-fold plugin panels are separate chunks: each pulls its own queries
// and tables, so the config form paints without downloading them up front.
const PluginContributionsPanel = lazy(async () => {
	const mod = await import("../components/plugin-contributions-panel");

	return { default: mod.PluginContributionsPanel };
});
const PluginGrantPanel = lazy(async () => {
	const mod = await import("../components/plugin-grant-panel");

	return { default: mod.PluginGrantPanel };
});
const PluginOperationsPanel = lazy(async () => {
	const mod = await import("../components/plugin-operations-panel");

	return { default: mod.PluginOperationsPanel };
});
const PluginUiSwitches = lazy(async () => {
	const mod = await import("./components/plugin-ui-switches");

	return { default: mod.PluginUiSwitches };
});

/** A file this page may import: the export format, version 1, with its values object. */
function isPluginConfigExport(value: unknown): value is PluginConfigExport {
	if (typeof value !== "object" || value === null) return false;

	return (
		Reflect.get(value, "format") === "reelvault.plugin-config" &&
		Reflect.get(value, "formatVersion") === 1 &&
		typeof Reflect.get(value, "pluginId") === "string" &&
		typeof Reflect.get(value, "values") === "object"
	);
}

/** A field can be reset to its default when it has one and the form holds something else. */
/** The field a rejected config save names (`plugin.config_invalid` with `params.field`), if any. */
function invalidConfigField(error: unknown): string | null {
	if (!error || typeof error !== "object") return null;

	const { code, params } = error as { code?: unknown; params?: unknown };
	if (code !== ERROR_CODES.pluginConfigInvalid || !params || typeof params !== "object") return null;

	const { field } = params as { field?: unknown };

	return typeof field === "string" ? field : null;
}

function canRestoreField(field: { type: string; default?: unknown }, value: unknown): boolean {
	return field.type !== "secret" && field.default !== undefined && JSON.stringify(value) !== JSON.stringify(field.default);
}

function initialFormValues(configDetails: NonNullable<ReturnType<typeof useAdminPluginConfig>["configDetails"]>): Record<string, unknown> {
	const initial: Record<string, unknown> = { ...configDetails.config };
	for (const field of configDetails.fields) {
		if (initial[field.name] === undefined && field.default !== undefined) {
			initial[field.name] = field.default;
		}
	}

	return initial;
}

async function readConfigFile(file: File): Promise<PluginConfigExport | null> {
	try {
		const parsed: unknown = JSON.parse(await file.text());

		return isPluginConfigExport(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

interface PluginConfigHeaderProps {
	configId: string;
	isImporting: boolean;
	isReloading: boolean;
	onExport: () => Promise<void>;
	onImportFile: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
	onReload: (pluginId: string) => Promise<unknown>;
	pluginName: string;
	status: PluginAdminStatus | undefined;
}

function PluginConfigHeader({
	configId,
	isImporting,
	isReloading,
	onExport,
	onImportFile,
	onReload,
	pluginName,
	status,
}: PluginConfigHeaderProps) {
	const importInput = useRef<HTMLInputElement>(null);
	const edit = status?.actions?.edit;
	const manage = status?.actions?.manage;

	return (
		<AdminPageHeader
			title={m.admin_plugins_settings_for({ name: pluginName })}
			actions={
				<div className="flex flex-wrap items-center gap-2">
					<Button variant="outline" size="sm" nativeButton={false} render={<Link to={"/admin/plugins"} />}>
						<ArrowLeft className="size-3.5" />
						{m.admin_plugins_back_to_list()}
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={!actionAllowed(edit)}
						title={actionReason(edit)}
						onClick={() => detach(onExport())}
					>
						<Download className="size-3.5" />
						{m.admin_plugins_config_export()}
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={isImporting || !actionAllowed(edit)}
						title={actionReason(edit)}
						onClick={() => importInput.current?.click()}
					>
						<Upload className="size-3.5" />
						{m.admin_plugins_config_import()}
					</Button>
					<input
						ref={importInput}
						type="file"
						accept="application/json,.json"
						aria-label={m.admin_plugins_config_import()}
						className="sr-only"
						onChange={(event) => detach(onImportFile(event))}
					/>
					<Button
						tone="muted"
						variant="ghost"
						size="sm"
						disabled={isReloading || !actionAllowed(manage)}
						title={actionReason(manage)}
						onClick={() => detach(() => onReload(configId))}
					>
						<RefreshCw className={cn("size-3.5", { "animate-spin": isReloading })} />
						{m.admin_plugins_reload()}
					</Button>
				</div>
			}
		/>
	);
}

interface PluginConfigurationPanelProps {
	configDetails: PluginConfigDetails;
	formValues: Record<string, unknown>;
	showSecrets: Record<string, boolean>;
	fieldErrors: Record<string, string | undefined>;
	edit: ActionDecision | undefined;
	manage: ActionDecision | undefined;
	hasChanges: boolean;
	isResetting: boolean;
	isUpdating: boolean;
	onToggleSecret: (fieldName: string) => void;
	onChange: (name: string, value: unknown) => void;
	onResetDefaults: () => Promise<void>;
	onSubmit: () => Promise<void>;
}

function PluginConfigurationPanel({
	configDetails,
	formValues,
	showSecrets,
	fieldErrors,
	edit,
	manage,
	hasChanges,
	isResetting,
	isUpdating,
	onToggleSecret,
	onChange,
	onResetDefaults,
	onSubmit,
}: PluginConfigurationPanelProps) {
	const fields = configDetails.fields;
	if (fields.length === 0) return <PluginEmptyConfig pluginName={configDetails.name} />;

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				detach(onSubmit());
			}}
			className="flex flex-col gap-6"
		>
			<AdminSection title={m.admin_plugins_config_parameters()}>
				<div className="grid grid-cols-1 gap-4">
					{fields.map((field) => (
						<div key={field.name} className="flex flex-col gap-2">
							<PluginFieldRenderer
								field={field}
								value={formValues[field.name]}
								showSecret={Boolean(showSecrets[field.name])}
								onToggleSecret={() => onToggleSecret(field.name)}
								onChange={(val) => onChange(field.name, val)}
								error={fieldErrors[field.name]}
							/>
							{fieldErrors[field.name] && <p className="text-destructive text-xs">{fieldErrors[field.name]}</p>}
							{canRestoreField(field, formValues[field.name]) && (
								<Button
									tone="muted"
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => onChange(field.name, field.default)}
									className="self-start"
								>
									<RotateCcw className="size-3" />
									{m.admin_plugins_field_reset()}
								</Button>
							)}
						</div>
					))}
				</div>
			</AdminSection>

			<div className="border-border/80 flex flex-col gap-2 border-t pt-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<ConfirmAction
						trigger={
							<Button
								tone="muted"
								type="button"
								variant="ghost"
								size="sm"
								disabled={isResetting || !actionAllowed(edit)}
								title={actionReason(edit)}
							>
								<RotateCcw className="size-3.5" />
								{m.admin_settings_restore_default()}
							</Button>
						}
						title={m.admin_plugins_config_reset_confirm()}
						description={m.admin_plugins_config_reset_description()}
						confirmLabel={m.admin_settings_restore_default()}
						onConfirm={onResetDefaults}
					/>

					<div className="flex items-center gap-3">
						<Button type="button" variant="ghost" size="sm" nativeButton={false} render={<Link to={"/admin/plugins"} />}>
							{m.common_cancel()}
						</Button>
						<AsyncButton
							type="submit"
							size="sm"
							isPending={isUpdating}
							pendingLabel={m.common_saving_dots()}
							disabled={!(actionAllowed(edit) && hasChanges)}
							title={actionReason(edit)}
							className="gap-1.5 text-xs"
						>
							<Save className="size-3.5" />
							{m.admin_plugins_save_config()}
						</AsyncButton>
					</div>
				</div>
				<ActionReasons decisions={[edit, manage]} />
			</div>
		</form>
	);
}

export default function AdminPluginSettingsPage() {
	const params = useParams({ from: "/admin/plugins/$id" });
	const pluginId = params.id;
	const { tab } = useSearch({ from: "/admin/plugins/$id" });
	const navigate = useNavigate({ from: "/admin/plugins/$id" });
	const activeTab = tab !== undefined && (isPluginSettingsTab(tab) || tab.includes(":")) ? tab : DEFAULT_PLUGIN_SETTINGS_TAB;
	const setActiveTab = (next: string) => {
		detach(
			navigate({
				search: (previous: Record<string, unknown>) => ({
					...previous,
					tab: next === DEFAULT_PLUGIN_SETTINGS_TAB ? undefined : next,
				}),
				replace: true,
			}),
		);
	};

	const {
		configDetails,
		isLoading,
		isError,
		error,
		refetch,
		updateConfig,
		isUpdating,
		resetConfig,
		importConfig,
		exportConfig,
		isResetting,
		isImporting,
	} = useAdminPluginConfig(pluginId);
	const { plugins, reloadPlugin, isReloading } = useAdminPlugins();
	const status = plugins.find((plugin) => plugin.id === pluginId);
	const edit = status?.actions?.edit;
	const manage = status?.actions?.manage;

	const [formValues, setFormValues] = useState<Record<string, unknown>>({});
	// The values as saved on the server: the form is dirty when it differs from them.
	const [savedValues, setSavedValues] = useState<Record<string, unknown>>({});
	const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
	const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});

	const [syncedConfigDetails, setSyncedConfigDetails] = useState<typeof configDetails>();
	if (configDetails !== syncedConfigDetails) {
		setSyncedConfigDetails(configDetails);
		if (configDetails?.config) {
			const initial = initialFormValues(configDetails);
			setFormValues(initial);
			setSavedValues(initial);
		}
	}

	const hasChanges = JSON.stringify(formValues) !== JSON.stringify(savedValues);
	const { leaveRequested, answerLeave } = useUnsavedChangesGuard(hasChanges);

	const handleValueChange = (name: string, value: unknown) => {
		setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
		setFormValues((prev) => ({
			...prev,
			[name]: value,
		}));
	};

	const toggleSecretVisibility = (fieldName: string) => {
		setShowSecrets((prev) => ({
			...prev,
			[fieldName]: !prev[fieldName],
		}));
	};

	const handleResetDefaults = async () => {
		try {
			await resetConfig();
		} catch {
			// Toast is handled by hook
		}
	};

	const handleExport = async () => {
		try {
			const exported = await exportConfig();
			saveBlobAsDownload(new Blob([`${JSON.stringify(exported, null, 2)}\n`], { type: "application/json" }), `${pluginId}-config.json`);
		} catch (exportError) {
			toastError(m.admin_plugins_config_export_failed(), exportError);
		}
	};

	const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		event.target.value = "";
		if (!file) return;

		const parsed = await readConfigFile(file);
		if (!parsed) {
			toast.error(m.admin_plugins_config_import_invalid());

			return;
		}

		try {
			await importConfig(parsed);
		} catch {
			// Toast is handled by hook
		}
	};

	const handleSubmit = async () => {
		const validationErrors = configDetails ? validatePluginConfigFields(configDetails.fields, formValues) : {};
		if (Object.keys(validationErrors).length > 0) {
			setFieldErrors(validationErrors);

			return;
		}
		try {
			setFieldErrors({});
			await updateConfig(formValues);
		} catch (saveError) {
			// The hook shows the toast; the named field also gets an inline message.
			const field = invalidConfigField(saveError);
			if (field) setFieldErrors({ [field]: m.admin_plugins_config_field_error() });
		}
	};

	if (isLoading) {
		// The loaded title is the plugin name (data-derived); the spinner label stands in until it arrives.
		return (
			<div className="flex flex-col gap-6">
				<AdminPageHeader title={m.admin_plugins_loading_config()} />
				<AdminSection>
					<div aria-hidden="true" className="flex flex-col gap-3">
						<Skeleton className="h-4 w-40" />
						<Skeleton className="h-9 w-full max-w-md" />
						<Skeleton className="h-9 w-full" />
					</div>
					<AppLoadingState label={m.admin_plugins_loading_config()} className="min-h-24" />
				</AdminSection>
			</div>
		);
	}

	if (!configDetails) {
		return (
			<AppErrorState
				title={m.admin_plugins_failed_to_load_config()}
				description={getSdkErrorMessage(error) ?? m.admin_plugins_check_state_hint()}
				error={error}
				onRetry={() => detach(refetch)}
			/>
		);
	}

	const pluginSettingsTabs = [
		{ value: "configuration", icon: Sliders, label: m.admin_plugins_config_parameters() },
		{ value: "consent", icon: ShieldCheck, label: m.admin_plugins_grant_title() },
		{ value: "contributions", icon: Boxes, label: m.admin_plugins_contributions_title() },
		{ value: "operations", icon: Activity, label: m.admin_plugins_operations_title() },
		{ value: "interface", icon: Eye, label: m.admin_plugins_ui_heading() },
	] as const;

	return (
		<div className="flex flex-col gap-6">
			{isError && <EditorMessage message={m.admin_plugins_failed_to_load_config()} onRetry={() => detach(refetch)} />}
			<PluginConfigHeader
				configId={configDetails.id}
				isImporting={isImporting}
				isReloading={isReloading}
				onExport={handleExport}
				onImportFile={handleImportFile}
				onReload={reloadPlugin}
				pluginName={configDetails.name}
				status={status}
			/>

			<Tabs
				value={activeTab}
				orientation="vertical"
				onValueChange={setActiveTab}
				className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-8"
			>
				<TabsList size="lg" className="max-w-full lg:sticky lg:top-20 lg:w-56 lg:shrink-0 lg:self-start">
					{pluginSettingsTabs.map(({ value, icon: Icon, label }) => (
						<TabsTrigger key={value} value={value} size="comfortable">
							<Icon className="size-3.5" aria-hidden="true" />
							<span>{label}</span>
						</TabsTrigger>
					))}
					{/* PLUGIN TABS (host admin-plugin) — render nothing when there is no contribution */}
					<Suspense fallback={null}>
						<LazyPluginTabTriggers host="admin-plugin" />
					</Suspense>
				</TabsList>

				<TabsContent value="configuration">
					<PluginConfigurationPanel
						configDetails={configDetails}
						formValues={formValues}
						showSecrets={showSecrets}
						fieldErrors={fieldErrors}
						edit={edit}
						manage={manage}
						hasChanges={hasChanges}
						isResetting={isResetting}
						isUpdating={isUpdating}
						onToggleSecret={toggleSecretVisibility}
						onChange={handleValueChange}
						onResetDefaults={handleResetDefaults}
						onSubmit={handleSubmit}
					/>
				</TabsContent>

				<TabsContent value="consent">
					<Suspense fallback={<Skeleton className="h-32 w-full" />}>
						<PluginGrantPanel pluginId={pluginId} errorCode={status?.errorCode} />
					</Suspense>
				</TabsContent>

				<TabsContent value="contributions">
					<Suspense fallback={<Skeleton className="h-32 w-full" />}>
						<PluginContributionsPanel pluginId={pluginId} />
					</Suspense>
				</TabsContent>

				<TabsContent value="operations">
					<Suspense fallback={<Skeleton className="h-32 w-full" />}>
						<PluginOperationsPanel pluginId={pluginId} />
					</Suspense>
				</TabsContent>

				<TabsContent value="interface">
					<Suspense fallback={<Skeleton className="h-24 w-full" />}>
						<PluginUiSwitches pluginId={pluginId} />
					</Suspense>
				</TabsContent>

				<Suspense fallback={null}>
					<LazyPluginTabContents host="admin-plugin" params={{ pluginId }} />
				</Suspense>
			</Tabs>

			<UnsavedChangesDialog open={leaveRequested} onAnswer={answerLeave} />
		</div>
	);
}
