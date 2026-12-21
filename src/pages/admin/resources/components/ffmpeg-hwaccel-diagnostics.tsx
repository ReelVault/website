import type { AdminFfmpegCapabilities } from "@reelvault/sdk";
import { cn } from "cn";
import { CheckCircle2, Gpu, RefreshCw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { useFfmpegCapabilities } from "@/client/hooks/use-ffmpeg-capabilities";
import { AppErrorState } from "@/components/app-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { detach } from "@/lib/detach";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { translateCode } from "@/utils/translate-error";

const HWACCEL_LABELS: Record<AdminFfmpegCapabilities["effective"]["type"], string> = {
	none: m.player_hwaccel_cpu(),
	nvenc: "NVIDIA NVENC",
	vaapi: "VAAPI",
	qsv: "Intel Quick Sync",
	amf: "AMD AMF",
	videotoolbox: "VideoToolbox",
};

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
			<span className="text-muted-foreground min-w-56 shrink-0 text-sm">{label}</span>
			<span className="min-w-0 text-sm wrap-break-word">{children}</span>
		</div>
	);
}

function getVerificationResultText(ok: boolean, code: string | null): string {
	if (ok) return m.admin_resources_succeeded();

	if (code) return translateCode(code, m.components_unknown_error());

	return m.common_error();
}

function toneMappingStatusFor(capabilities: AdminFfmpegCapabilities): ReactNode {
	if (capabilities.toneMapping === "auto" && capabilities.toneMappingMethod !== "none") {
		return (
			<span>
				{m.admin_resources_active_paren()}
				<code className="font-mono text-xs">{capabilities.toneMappingMethod}</code>
				{m.admin_resources_tonemap_algorithm_suffix({ algorithm: capabilities.toneMapAlgorithm })}
			</span>
		);
	}

	if (capabilities.toneMapping === "none") {
		return <span className="text-muted-foreground">{m.admin_resources_disabled_in_settings()}</span>;
	}

	return <span className="text-warning">{m.admin_resources_no_hdr_tonemap_note()}</span>;
}

type DecodeTest = NonNullable<AdminFfmpegCapabilities["decodeTest"]>;

function CapabilityBadges({
	isHardware,
	accelerator,
	decodeTest,
}: {
	isHardware: boolean;
	accelerator: AdminFfmpegCapabilities["effective"]["type"];
	decodeTest: DecodeTest | null;
}) {
	return (
		<div className="flex flex-wrap items-center gap-2">
			{isHardware ? (
				<Badge variant="success">
					<Gpu data-icon="inline-start" />
					{HWACCEL_LABELS[accelerator]}
				</Badge>
			) : (
				<Badge variant="secondary">{m.player_hwaccel_cpu()}</Badge>
			)}
			{decodeTest && (
				<Badge variant={decodeTest.ok ? "success" : "destructive"}>
					{decodeTest.ok ? <CheckCircle2 data-icon="inline-start" /> : <TriangleAlert data-icon="inline-start" />}
					{m.admin_resources_decoding_status({ status: decodeTest.ok ? m.common_ok() : m.admin_resources_error_word() })}
				</Badge>
			)}
		</div>
	);
}

function DriDeviceRow({ capabilities }: { capabilities: AdminFfmpegCapabilities }) {
	return (
		<InfoRow label={m.admin_resources_drm_device()}>
			{capabilities.driDevice !== null ? (
				<code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{capabilities.driDevice}</code>
			) : (
				<span className="text-muted-foreground">{m.admin_resources_not_detected()}</span>
			)}
			{capabilities.effective.type === "nvenc" && (
				<span className="text-muted-foreground block text-xs">{m.admin_resources_nvenc_dev_dri_note()}</span>
			)}
		</InfoRow>
	);
}

function ApiBadges({ values }: { values: AdminFfmpegCapabilities["hwaccelApis"] }) {
	return (
		<InfoRow label={m.admin_resources_hardware_apis()}>
			{values.length > 0 ? (
				<span className="flex flex-wrap gap-1">
					{values.map((api) => (
						<Badge key={api} variant="outline" size="sm">
							{api}
						</Badge>
					))}
				</span>
			) : (
				<span className="text-muted-foreground">{m.common_none_lowercase()}</span>
			)}
		</InfoRow>
	);
}

function HardwareEncoderBadges({ values }: { values: AdminFfmpegCapabilities["hardwareEncoders"] }) {
	return (
		<InfoRow label={m.admin_resources_hw_encoders()}>
			{values.length > 0 ? (
				<span className="flex flex-wrap gap-1">
					{values.map((encoder) => (
						<Badge key={encoder} variant="outline" size="sm">
							<code className="font-mono">{encoder}</code>
						</Badge>
					))}
				</span>
			) : (
				<span className="text-muted-foreground">{m.admin_resources_missing_in_ffmpeg_binary()}</span>
			)}
		</InfoRow>
	);
}

function VerificationRow({ label, ok, code, detail }: { label: string; ok: boolean | null; code: string | null; detail: string | null }) {
	return (
		<div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
			<span className="text-muted-foreground min-w-56 shrink-0 text-sm">{label}</span>
			{ok === null ? (
				<span className="text-muted-foreground text-sm">{m.common_no_value()}</span>
			) : (
				<span className="flex min-w-0 flex-col gap-0.5">
					<span className={cn("flex items-center gap-1.5 text-sm", ok ? "text-success" : "text-destructive font-medium")}>
						{ok ? <CheckCircle2 className="size-4" /> : <TriangleAlert className="size-4" />}
						{getVerificationResultText(ok, code)}
					</span>
					{detail !== null && <span className="text-muted-foreground font-mono text-xs wrap-break-word">{detail}</span>}
				</span>
			)}
		</div>
	);
}

export function FfmpegHwaccelDiagnostics() {
	const { capabilities, isLoading, isRefreshing, refresh, error, refetch } = useFfmpegCapabilities();

	if (isLoading) {
		return (
			<AdminSection title={m.admin_resources_detected_capabilities()}>
				<div className="flex flex-col gap-3">
					<Skeleton className="h-5 w-64" />
					<Skeleton className="h-4 w-full" />
					<Skeleton className="h-4 w-3/4" />
					<Skeleton className="h-4 w-1/2" />
				</div>
			</AdminSection>
		);
	}

	if (!capabilities) {
		return (
			<AdminSection title={m.admin_resources_detected_capabilities()}>
				<AppErrorState error={error} onRetry={() => detach(refetch())} />
			</AdminSection>
		);
	}

	const { effective, verification, decodeTest } = capabilities;
	const isHardware = effective.type !== "none";
	const configuredLabel = capabilities.configured === "auto" ? m.admin_resources_hwaccel_auto() : HWACCEL_LABELS[capabilities.configured];

	return (
		<AdminSection
			title={m.admin_resources_detected_capabilities()}
			badge={<CapabilityBadges isHardware={isHardware} accelerator={effective.type} decodeTest={decodeTest} />}
			actions={
				<Button variant="outline" size="sm" disabled={isRefreshing} onClick={() => refresh()}>
					<RefreshCw className={cn("size-4", { "animate-spin": isRefreshing })} />
					{m.admin_resources_redetect()}
				</Button>
			}
		>
			<div className="flex flex-col gap-2.5">
				<InfoRow label={m.admin_resources_ffmpeg_version()}>{capabilities.version}</InfoRow>
				<InfoRow label={m.admin_resources_binary_path()}>
					<code className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{capabilities.binaryPath}</code>
				</InfoRow>
				<InfoRow label={m.admin_resources_hwaccel_configured()}>{configuredLabel}</InfoRow>
				<InfoRow label={m.admin_resources_hwaccel_effective()}>
					{HWACCEL_LABELS[effective.type]}
					{effective.device !== null && (
						<span className="text-muted-foreground">{m.admin_resources_effective_device({ device: effective.device })}</span>
					)}
				</InfoRow>
				<InfoRow label={m.admin_resources_video_encoders()}>
					{m.admin_resources_h264_encoder_label()}
					<code className="font-mono text-xs">{effective.h264Encoder}</code>
					{m.admin_resources_hevc_encoder_label()}
					<code className="font-mono text-xs">{effective.hevcEncoder}</code>
				</InfoRow>
				<DriDeviceRow capabilities={capabilities} />
				<VerificationRow
					label={m.admin_resources_encoder_test_boot()}
					ok={verification?.ok ?? null}
					code={verification?.code ?? null}
					detail={verification?.detail ?? null}
				/>
				{decodeTest && (
					<VerificationRow
						label={m.admin_resources_decode_test_label({ accelerator: HWACCEL_LABELS[decodeTest.accelerator] })}
						ok={decodeTest.ok}
						code={decodeTest.code}
						detail={decodeTest.detail}
					/>
				)}
				<ApiBadges values={capabilities.hwaccelApis} />
				<HardwareEncoderBadges values={capabilities.hardwareEncoders} />
				<InfoRow label={m.admin_resources_tonemapping()}>{toneMappingStatusFor(capabilities)}</InfoRow>
			</div>

			{verification !== null && !verification.ok && (
				<p className="border-warning/30 bg-warning/10 text-muted-foreground rounded-lg border p-3 text-xs">
					{m.admin_resources_accel_failed_notice()}
				</p>
			)}
		</AdminSection>
	);
}
