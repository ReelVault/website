import type { MediaFileWithRelation } from "@reelvault/sdk";
import { useNavigate } from "@tanstack/react-router";
import { detach } from "@/lib/detach";
import { MediaFileMetadataCard } from "./media-file-metadata-card";
import { MediaFileRelationsSection } from "./media-file-relations-section";
import { MediaFileStreamsSection } from "./media-file-streams-section";
import { MediaFileSubtitlesSection } from "./media-file-subtitles-section";

interface MediaFileSidebarProps {
	file: MediaFileWithRelation;
}

export function MediaFileSidebar({ file }: MediaFileSidebarProps) {
	const navigate = useNavigate();
	const openReassign = () => detach(navigate({ to: "/admin/media/$id/reassign", params: { id: file.id } }));

	return (
		<div className="flex flex-col gap-6">
			<MediaFileMetadataCard file={file} onOpenReassign={openReassign} />

			<MediaFileRelationsSection file={file} onOpenReassign={openReassign} />

			<MediaFileSubtitlesSection mediaFileId={file.id} subtitles={file.subtitles} />

			<MediaFileStreamsSection videoStreams={file.videoStreams} audioStreams={file.audioStreams} />
		</div>
	);
}
