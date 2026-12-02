import { m } from "@/paraglide/messages";

export function getPressureLabel(pressure: string) {
	switch (pressure) {
		case "critical":
			return m.admin_resources_critical_word();
		case "high":
			return m.admin_resources_pressure_high();
		case "medium":
			return m.admin_resources_elevated();
		default:
			return m.admin_resources_pressure_normal();
	}
}
