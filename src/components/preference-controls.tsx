import { cn } from "cn";
import { ArrowLeft, X } from "lucide-react";
import { type ReactNode, useId } from "react";

import { Badge } from "@/components/ui/badge";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { m } from "@/paraglide/messages";

export function PreferenceSelect({
	label,
	description,
	value,
	onChange,
	options,
	ariaLabel,
	descriptionId,
}: {
	label: string;
	description?: string;
	value: string;
	onChange: (value: string) => void;
	options: string[][];
	ariaLabel?: string;
	descriptionId?: string;
}) {
	const triggerId = useId();

	return (
		<Field className="min-w-0 gap-2">
			<FieldLabel htmlFor={triggerId}>{label}</FieldLabel>
			<Select value={value} onValueChange={(nextValue) => nextValue !== null && onChange(nextValue)}>
				<SelectTrigger id={triggerId} aria-label={ariaLabel} aria-describedby={descriptionId} className="max-w-full">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					<SelectGroup>
						{options.map(([optionValue, optionLabel]) => (
							<SelectItem key={optionValue} value={optionValue}>
								{optionLabel}
							</SelectItem>
						))}
					</SelectGroup>
				</SelectContent>
			</Select>
			{description ? <FieldDescription id={descriptionId}>{description}</FieldDescription> : null}
		</Field>
	);
}

/** Bordered preference surface shared by settings rows and profile preference lists. */
export function PreferenceRow({
	as: Component = "div",
	layout = "inline",
	className,
	children,
}: {
	as?: "div" | "li";
	layout?: "inline" | "stacked" | "split";
	className?: string;
	children: ReactNode;
}) {
	return (
		<Component
			className={cn(
				"border-border bg-background/40 rounded-xl border text-sm",
				layout === "inline" && "flex min-h-11 items-center gap-3 px-3",
				layout === "stacked" && "flex min-h-14 flex-col justify-center gap-1 p-3",
				layout === "split" && "flex items-center justify-between gap-4 p-3",
				className,
			)}
		>
			{children}
		</Component>
	);
}

export function PreferenceToggle({
	label,
	description,
	checked,
	onChange,
}: {
	label: string;
	description: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<PreferenceRow layout="stacked">
			<div className="flex items-center gap-3">
				<Switch checked={checked} onCheckedChange={(value) => onChange(value)} aria-label={label} />
				<span>{label}</span>
			</div>
			<p className="text-muted-foreground text-xs leading-snug">{description}</p>
		</PreferenceRow>
	);
}

/** Ordered, de-duplicated language list stored as a comma-separated string (first = highest priority). */
export function PreferenceLanguageList({
	label,
	description,
	value,
	onChange,
	options,
}: {
	label: string;
	description?: string;
	value: string;
	onChange: (value: string) => void;
	options: string[][];
}) {
	const selected = value
		.split(",")
		.map((code) => code.trim())
		.filter((code) => code !== "");
	const labelFor = (code: string) => options.find(([optionValue]) => optionValue === code)?.[1] ?? code;
	const commit = (codes: string[]) => onChange(codes.join(","));
	const selectedCodes = new Set(selected);
	const remaining = options.flatMap(([code, name]) => (code && name && !selectedCodes.has(code) ? [{ code, name }] : []));

	return (
		<Field className="gap-2">
			<FieldLabel>{label}</FieldLabel>
			{selected.length > 0 && (
				<ol className="flex flex-wrap gap-2">
					{selected.map((code, index) => (
						<li key={code}>
							<Badge variant="secondary">
								<span className="text-muted-foreground font-mono text-xs">{index + 1}</span>
								{labelFor(code)}
								{index > 0 && (
									<button
										type="button"
										className="text-muted-foreground hover:text-foreground -m-3.5 p-3.5 sm:m-0 sm:p-0"
										aria-label={m.user_language_list_move_earlier({ language: labelFor(code) })}
										onClick={() => commit([...selected.slice(0, index - 1), code, selected[index - 1] ?? "", ...selected.slice(index + 1)])}
									>
										<ArrowLeft className="size-3" />
									</button>
								)}
								<button
									type="button"
									className="text-muted-foreground hover:text-foreground -m-3.5 p-3.5 sm:m-0 sm:p-0"
									aria-label={m.user_language_list_remove({ language: labelFor(code) })}
									onClick={() => commit(selected.filter((entry) => entry !== code))}
								>
									<X className="size-3" />
								</button>
							</Badge>
						</li>
					))}
				</ol>
			)}
			{remaining.length > 0 && (
				<Select value="" onValueChange={(code) => code !== null && code !== "" && commit([...selected, code])}>
					<SelectTrigger aria-label={label} className="w-full">
						<SelectValue placeholder={m.user_language_list_add()} />
					</SelectTrigger>
					<SelectContent>
						<SelectGroup>
							{remaining.map((option) => (
								<SelectItem key={option.code} value={option.code}>
									{option.name}
								</SelectItem>
							))}
						</SelectGroup>
					</SelectContent>
				</Select>
			)}
			{description ? <FieldDescription>{description}</FieldDescription> : null}
		</Field>
	);
}
