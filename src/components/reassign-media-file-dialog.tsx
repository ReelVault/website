import { Layers } from "lucide-react";
import { ReassignMediaFilePanel } from "@/components/media-files/reassign-media-file-panel";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { m } from "@/paraglide/messages";

interface ReassignMediaFileDialogProps {
	mediaFileId: string;
	fileName: string;
	mediaType: "movie" | "tv_show";
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSuccess?: () => void;
}

export function ReassignMediaFileDialog({ mediaFileId, fileName, mediaType, open, onOpenChange, onSuccess }: ReassignMediaFileDialogProps) {
	const handleSuccess = () => {
		onOpenChange(false);
		onSuccess?.();
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle className="flex items-center">
						<Layers className="text-primary size-5" />
						{m.components_reassign_dialog_title()}
					</DialogTitle>
					<DialogDescription>
						{m.components_reassign_dialog_desc_1()}
						<span className="text-foreground font-mono">{fileName}</span> {m.components_reassign_dialog_desc_2()}
					</DialogDescription>
				</DialogHeader>

				<ReassignMediaFilePanel
					mediaFileId={mediaFileId}
					fileName={fileName}
					mediaType={mediaType}
					variant="dialog"
					onSuccess={handleSuccess}
				/>
			</DialogContent>
		</Dialog>
	);
}
