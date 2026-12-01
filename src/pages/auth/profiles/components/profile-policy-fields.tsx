import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";
import {
	INHERIT_RATING,
	isInvalidPolicy,
	type ProfilePolicyValues,
	RATING_CEILING_OPTIONS,
	UNRESTRICTED_RATING,
} from "./profile-policy.utils";

const RATING_OPTIONS = [INHERIT_RATING, ...RATING_CEILING_OPTIONS] as const;

function ratingLabel(rating: (typeof RATING_OPTIONS)[number]): string {
	if (rating === INHERIT_RATING) return m.profile_policy_rating_inherit();
	if (rating === UNRESTRICTED_RATING) return m.profile_policy_rating_unrestricted();

	return rating;
}

/** Shared policy controls for profile creation and editing; intentionally independent of Kids. */
export function ProfilePolicyFields({
	idPrefix,
	value,
	onChange,
	disabled = false,
}: {
	idPrefix: string;
	value: ProfilePolicyValues;
	onChange: (value: ProfilePolicyValues) => void;
	disabled?: boolean;
}) {
	const invalid = isInvalidPolicy(value);

	return (
		<>
			<Field className="max-w-xl gap-3">
				<FieldLabel htmlFor={`${idPrefix}-rating`}>{m.profile_policy_rating_label()}</FieldLabel>
				<Select
					value={value.ratingCeiling}
					disabled={disabled}
					onValueChange={(next) => {
						const rating = RATING_OPTIONS.find((option) => option === next);
						if (rating) onChange({ ...value, ratingCeiling: rating });
					}}
				>
					<SelectTrigger id={`${idPrefix}-rating`} className="w-full" aria-label={m.profile_policy_rating_label()}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{RATING_OPTIONS.map((rating) => (
							<SelectItem key={rating} value={rating}>
								{ratingLabel(rating)}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<FieldDescription>{m.profile_policy_rating_description()}</FieldDescription>
			</Field>

			<Field className="max-w-xl gap-3">
				<div className="flex items-center justify-between gap-4">
					<FieldLabel htmlFor={`${idPrefix}-block-playback`}>{m.profile_policy_block_playback_label()}</FieldLabel>
					<Switch
						id={`${idPrefix}-block-playback`}
						checked={value.blockPlayback}
						disabled={disabled}
						onCheckedChange={(blockPlayback) => onChange({ ...value, blockPlayback })}
					/>
				</div>
				<FieldDescription>{m.profile_policy_block_playback_description()}</FieldDescription>
			</Field>

			<Field className="max-w-xl gap-3">
				<div className="flex items-center justify-between gap-4">
					<FieldLabel htmlFor={`${idPrefix}-block-creation`}>{m.profile_policy_block_creation_label()}</FieldLabel>
					<Switch
						id={`${idPrefix}-block-creation`}
						checked={value.blockProfileCreation}
						disabled={disabled}
						onCheckedChange={(blockProfileCreation) => onChange({ ...value, blockProfileCreation })}
					/>
				</div>
				<FieldDescription>{m.profile_policy_block_creation_description()}</FieldDescription>
			</Field>

			{invalid && <FieldError>{m.profile_policy_invalid_combination()}</FieldError>}
		</>
	);
}
