import { useUiScale } from "@/client/hooks/use-interface-scale";
import { useProfileAccent } from "@/client/hooks/use-profile-accent";
import { useBackdropBlur, useImageWidthLimit } from "@/client/hooks/use-web-display-preferences";
import { PreferenceSelect, PreferenceToggle } from "@/components/preference-controls";
import { m } from "@/paraglide/messages";
import { setUiScale, UI_SCALES } from "@/utils/interface-scale";
import { PROFILE_ACCENTS, type ProfileAccent, setProfileAccent } from "@/utils/profile-accent";
import { setBackdropBlur, setImageWidthLimit } from "@/utils/web-display-preferences";

const WIDTH_OPTIONS = [
	["750", m.settings_image_width_saver()],
	["1080", m.settings_image_width_balanced()],
	["1500", m.settings_image_width_high()],
	["1920", m.settings_image_width_original()],
] as const;

const SCALE_OPTIONS = UI_SCALES.map((scale) => [String(scale), `${scale}%`]);

const ACCENT_LABELS: Record<ProfileAccent, () => string> = {
	amber: m.settings_accent_amber,
	blue: m.settings_accent_blue,
	default: m.settings_accent_default,
	rose: m.settings_accent_rose,
};
const ACCENT_OPTIONS = PROFILE_ACCENTS.map((accent) => [accent, ACCENT_LABELS[accent]()]);

/** Display-only choices: no server preference exists, so these persist locally. */
export function WebDisplayPreferences({ profileId }: { profileId?: string }) {
	const blurred = useBackdropBlur();
	const widthLimit = useImageWidthLimit();
	const scale = useUiScale(profileId);
	const accent = useProfileAccent(profileId);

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
				<>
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
					<PreferenceSelect
						label={m.settings_accent_color()}
						description={m.settings_accent_color_desc()}
						value={accent}
						onChange={(value) => {
							const selected = PROFILE_ACCENTS.find((option) => option === value);
							if (selected !== undefined) setProfileAccent(profileId, selected);
						}}
						options={ACCENT_OPTIONS}
					/>
				</>
			)}
		</div>
	);
}
