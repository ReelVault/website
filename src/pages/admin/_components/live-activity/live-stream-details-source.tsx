import type { AdminLiveStreamItem } from "@reelvault/sdk";
import { Film } from "lucide-react";

import { m } from "@/paraglide/messages";
import { formatNumber } from "@/utils/format-utils";

interface LiveStreamDetailsSourceProps {
	stream: AdminLiveStreamItem;
	formattedDuration: string;
}

export function LiveStreamDetailsSource({ stream, formattedDuration }: LiveStreamDetailsSourceProps) {
	let audioLayoutSuffix = "";
	if (stream.audioChannelLayout) {
		audioLayoutSuffix = ` · ${stream.audioChannelLayout}`;
	} else if (stream.audioChannels) {
		audioLayoutSuffix = ` · ${stream.audioChannels} ch`;
	}

	return (
		<div className="border-border/50 bg-background/60 flex flex-col gap-1.5 rounded-lg border p-3">
			<div className="text-foreground flex items-center gap-1.5 font-sans text-xs font-semibold">
				<Film className="text-primary size-3.5" />
				<span>{m.admin_source_file_library_data()}</span>
			</div>
			<div className="grid gap-1 text-xs">
				<div className="flex justify-between gap-2">
					<span>{m.admin_source_video()}</span>
					<span className="text-foreground font-medium">
						{stream.videoCodec?.toUpperCase() ?? m.common_not_available()}
						{m.admin_live_video_profile_resolution({
							profile: stream.videoProfile ? ` (${stream.videoProfile})` : "",
							resolution: stream.width && stream.height ? `${stream.width}×${stream.height}` : m.common_not_available(),
						})}{" "}
						{stream.frameRate ? m.admin_live_frame_rate({ rate: stream.frameRate }) : ""}{" "}
						{stream.pixelFormat ? m.admin_live_pixel_format({ format: stream.pixelFormat }) : ""}
					</span>
				</div>
				<div className="flex justify-between gap-2">
					<span>{m.admin_source_audio()}</span>
					<span className="text-foreground truncate font-medium">
						{stream.audioStreamIndex !== null ? m.admin_live_audio_stream_index({ index: stream.audioStreamIndex }) : ""}
						{stream.audioCodec?.toUpperCase() ?? m.common_not_available()}
						{audioLayoutSuffix} {stream.audioLanguage ? m.admin_live_audio_language({ language: stream.audioLanguage.toUpperCase() }) : ""}
						{stream.audioTitle ? m.admin_live_audio_title({ title: stream.audioTitle }) : ""}
					</span>
				</div>
				<div className="flex justify-between gap-2">
					<span>{m.admin_live_bitrate_duration()}</span>
					<span className="text-foreground font-medium">
						{m.admin_live_bitrate_and_duration({
							bitrate: stream.bitrateKbps ? `${formatNumber(stream.bitrateKbps)} kbps` : m.player_no_data(),
							duration: formattedDuration,
						})}
					</span>
				</div>
			</div>
		</div>
	);
}
