import { FormFieldError } from "@/components/form-field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminSection } from "@/pages/admin/admin-ui";
import { m } from "@/paraglide/messages";
import { fieldErrorProps } from "@/utils/form-utils";

import { MetadataFinancialsFields } from "./metadata-financials-fields";
import { MetadataLockToggle } from "./metadata-lock-toggle";
import { MetadataTitlesFields } from "./metadata-titles-fields";
import type { MetadataBasicFields, MetadataFormState } from "./types";
import type { MetadataFieldErrors } from "./use-metadata-form";

export function MetadataBasicInfoSection({
	basic,
	lockedFields,
	errors,
	onChange,
	onToggleLock,
}: {
	basic: MetadataBasicFields;
	lockedFields: string[];
	errors?: MetadataFieldErrors;
	onChange: (field: keyof MetadataFormState, value: string) => void;
	onToggleLock: (field: string) => void;
}) {
	const lockedSet = new Set(lockedFields);
	const isLocked = (field: string) => lockedSet.has(field);

	return (
		<AdminSection title={m.admin_metadata_basic_info_section()}>
			<div className="grid gap-4 sm:grid-cols-2">
				<MetadataTitlesFields
					basic={basic}
					isLocked={isLocked}
					titleError={errors?.title}
					onChange={onChange}
					onToggleLock={onToggleLock}
				/>

				<div className="flex flex-col gap-1.5">
					<div className="flex items-center justify-between">
						<Label htmlFor="metadata-release-date">{m.admin_metadata_release_date_required()}</Label>
						<MetadataLockToggle
							field="releaseDate"
							label={m.admin_metadata_release_date_label()}
							isLocked={isLocked("releaseDate")}
							onToggle={onToggleLock}
						/>
					</div>
					<Input
						id="metadata-release-date"
						name="releaseDate"
						type="date"
						required
						value={basic.releaseDate}
						onChange={(e) => onChange("releaseDate", e.target.value)}
						{...fieldErrorProps(errors?.releaseDate, "metadata-release-date-error")}
					/>
					<FormFieldError id="metadata-release-date-error" error={errors?.releaseDate} />
				</div>

				<div className="flex flex-col gap-1.5">
					<div className="flex items-center justify-between">
						<Label htmlFor="metadata-status">{m.admin_metadata_production_status()}</Label>
						<MetadataLockToggle field="status" label={m.common_status()} isLocked={isLocked("status")} onToggle={onToggleLock} />
					</div>
					<Input
						id="metadata-status"
						name="status"
						autoComplete="off"
						value={basic.status}
						onChange={(e) => onChange("status", e.target.value)}
						placeholder={m.admin_metadata_status_placeholder()}
					/>
				</div>

				<MetadataFinancialsFields
					budget={basic.budget}
					revenue={basic.revenue}
					budgetError={errors?.budget}
					revenueError={errors?.revenue}
					isLocked={isLocked}
					onChange={onChange}
					onToggleLock={onToggleLock}
				/>
			</div>
		</AdminSection>
	);
}
