import { useBackdropBlur, useImageWidthLimit } from "@/client/hooks/use-web-display-preferences";
import { PreferenceSelect, PreferenceToggle } from "@/components/preference-controls";
import { m } from "@/paraglide/messages";
import { setBackdropBlur, setImageWidthLimit } from "@/utils/web-display-preferences";

const WIDTH_OPTIONS = [
	["750", m.settings_image_width_saver()],
	["1080", m.settings_image_width_balanced()],
	["1500", m.settings_image_width_high()],
	["1920", m.settings_image_width_original()],
] as const;

/** Display-only choices: no server preference field exists, so these persist locally. */
export function WebDisplayPreferences() {
	const blurred = useBackdropBlur();
	const widthLimit = useImageWidthLimit();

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
		</div>
	);
}
