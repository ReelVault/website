import { useUiScale } from "@/client/hooks/use-interface-scale";
import { useBackdropBlur, useImageWidthLimit } from "@/client/hooks/use-web-display-preferences";
import { PreferenceSelect, PreferenceToggle } from "@/components/preference-controls";
import { m } from "@/paraglide/messages";
import { setUiScale, UI_SCALES } from "@/utils/interface-scale";
import { setBackdropBlur, setImageWidthLimit } from "@/utils/web-display-preferences";

const WIDTH_OPTIONS = [
	["750", m.settings_image_width_saver()],
	["1080", m.settings_image_width_balanced()],
	["1500", m.settings_image_width_high()],
	["1920", m.settings_image_width_original()],
] as const;

const SCALE_OPTIONS = UI_SCALES.map((scale) => [String(scale), `${scale}%`]);

/** Display-only choices: no server preference exists, so these persist locally. */
export function WebDisplayPreferences({ profileId }: { profileId?: string }) {
	const blurred = useBackdropBlur();
	const widthLimit = useImageWidthLimit();
	const scale = useUiScale(profileId);

	return (
		<div className="grid gap-5 sm:grid-cols-2">
			<PreferenceToggle
				label={m.settings_blur_backdrops()}
				description={m.settings_blur_backdrops_desc()}
				checked={blurred}
				onChange={setBackdropBlur}
			/>
			<PreferenceSelect
				label={m.settings_image_width_limit()}
				description={m.settings_image_width_limit_desc()}
				value={String(widthLimit)}
				onChange={(value) => setImageWidthLimit(Number(value))}
				options={WIDTH_OPTIONS.map(([value, label]) => [value, label])}
			/>
			{profileId !== undefined && (
				<PreferenceSelect
					label={m.settings_interface_scale()}
					description={m.settings_interface_scale_desc()}
					value={String(scale)}
					onChange={(value) => {
						const selected = UI_SCALES.find((option) => String(option) === value);
						if (selected !== undefined) setUiScale(profileId, selected);
					}}
					options={SCALE_OPTIONS}
				/>
			)}
		</div>
	);
}
