import { m } from "@/paraglide/messages";

export const CATEGORY_NAMES: Record<string, { title: string; description: string }> = {
	library: {
		title: m.admin_workers_category_library(),
		description: m.admin_worker_indexing_jobs(),
	},
	media: {
		title: m.admin_workers_category_media(),
		description: m.admin_worker_technical_analysis(),
	},
	stream: {
		title: m.admin_workers_category_streaming(),
		description: m.admin_worker_session_transcoding(),
	},
	sync: {
		title: m.admin_workers_category_sync(),
		description: m.admin_worker_offline_sync_jobs(),
	},
	system: {
		title: m.admin_workers_category_system(),
		description: m.admin_worker_maintenance_jobs(),
	},
	application: {
		title: m.admin_workers_category_application(),
		description: m.admin_worker_core_jobs(),
	},
	plugins: {
		title: m.admin_nav_plugins(),
		description: m.admin_workers_plugins_jobs_desc(),
	},
	database_optimization: {
		title: m.admin_workers_category_database_optimization(),
		description: m.admin_workers_category_database_optimization_desc(),
	},
	file_cleanup: {
		title: m.admin_workers_category_file_cleanup(),
		description: m.admin_workers_category_file_cleanup_desc(),
	},
	other: {
		title: m.admin_workers_other_jobs(),
		description: m.admin_worker_other_workers(),
	},
};
