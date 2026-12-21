import {
	Anchor,
	Atom,
	Baby,
	Bike,
	Bird,
	Bomb,
	Book,
	BookOpen,
	Bot,
	Brain,
	Briefcase,
	Bug,
	Building,
	Cake,
	Camera,
	Car,
	Castle,
	Cat,
	ChefHat,
	Clapperboard,
	Clock,
	Cloud,
	CloudRain,
	Coffee,
	Compass,
	Cpu,
	Crosshair,
	Crown,
	Dices,
	Disc,
	Dog,
	Drama,
	Drum,
	Dumbbell,
	Eye,
	Factory,
	Film,
	Fish,
	Flame,
	Flower,
	Gamepad2,
	Gem,
	Ghost,
	Gift,
	Globe,
	GraduationCap,
	Guitar,
	Headphones,
	Heart,
	Hourglass,
	Joystick,
	Key,
	Landmark,
	Languages,
	Laptop,
	Laugh,
	Leaf,
	Library,
	LibraryBig,
	ListMusic,
	Lock,
	type LucideIcon,
	Map as MapIcon,
	Medal,
	Mic,
	MicVocal,
	Monitor,
	MonitorPlay,
	Moon,
	Mountain,
	Music,
	Newspaper,
	Orbit,
	Paintbrush,
	Palette,
	Piano,
	Pizza,
	Plane,
	Podcast,
	Popcorn,
	Projector,
	Puzzle,
	Radio,
	Rainbow,
	Rocket,
	Scroll,
	Search,
	Shield,
	Ship,
	Siren,
	Skull,
	Smartphone,
	Smile,
	Snowflake,
	Sofa,
	Sparkles,
	Speaker,
	Sprout,
	Star,
	Stars,
	Sun,
	Sword,
	Swords,
	Target,
	Telescope,
	Tent,
	Theater,
	Ticket,
	TrainFront,
	TreePine,
	Trees,
	Trophy,
	Tv,
	Users,
	Video,
	WandSparkles,
	Wind,
	Zap,
} from "lucide-react";

import { m } from "@/paraglide/messages";

/** A built-in icon a library can be given. `name` is the kebab-case part stored as `lucide:<name>`. */
export interface LibraryIconOption {
	name: string;
	Icon: LucideIcon;
	/** Search terms in the current language, space-separated. Read on each call so a locale change applies. */
	keywords: () => string;
}

export const LIBRARY_ICON_OPTIONS: readonly LibraryIconOption[] = [
	{ name: "film", Icon: Film, keywords: () => m.admin_libraries_icon_keywords_film() },
	{ name: "clapperboard", Icon: Clapperboard, keywords: () => m.admin_libraries_icon_keywords_clapperboard() },
	{ name: "tv", Icon: Tv, keywords: () => m.admin_libraries_icon_keywords_tv() },
	{ name: "monitor", Icon: Monitor, keywords: () => m.admin_libraries_icon_keywords_monitor() },
	{ name: "monitor-play", Icon: MonitorPlay, keywords: () => m.admin_libraries_icon_keywords_monitor_play() },
	{ name: "popcorn", Icon: Popcorn, keywords: () => m.admin_libraries_icon_keywords_popcorn() },
	{ name: "ticket", Icon: Ticket, keywords: () => m.admin_libraries_icon_keywords_ticket() },
	{ name: "projector", Icon: Projector, keywords: () => m.admin_libraries_icon_keywords_projector() },
	{ name: "video", Icon: Video, keywords: () => m.admin_libraries_icon_keywords_video() },
	{ name: "camera", Icon: Camera, keywords: () => m.admin_libraries_icon_keywords_camera() },
	{ name: "podcast", Icon: Podcast, keywords: () => m.admin_libraries_icon_keywords_podcast() },
	{ name: "radio", Icon: Radio, keywords: () => m.admin_libraries_icon_keywords_radio() },
	{ name: "headphones", Icon: Headphones, keywords: () => m.admin_libraries_icon_keywords_headphones() },
	{ name: "speaker", Icon: Speaker, keywords: () => m.admin_libraries_icon_keywords_speaker() },
	{ name: "music", Icon: Music, keywords: () => m.admin_libraries_icon_keywords_music() },
	{ name: "list-music", Icon: ListMusic, keywords: () => m.admin_libraries_icon_keywords_list_music() },
	{ name: "mic", Icon: Mic, keywords: () => m.admin_libraries_icon_keywords_mic() },
	{ name: "mic-vocal", Icon: MicVocal, keywords: () => m.admin_libraries_icon_keywords_mic_vocal() },
	{ name: "disc", Icon: Disc, keywords: () => m.admin_libraries_icon_keywords_disc() },
	{ name: "guitar", Icon: Guitar, keywords: () => m.admin_libraries_icon_keywords_guitar() },
	{ name: "piano", Icon: Piano, keywords: () => m.admin_libraries_icon_keywords_piano() },
	{ name: "drum", Icon: Drum, keywords: () => m.admin_libraries_icon_keywords_drum() },
	{ name: "drama", Icon: Drama, keywords: () => m.admin_libraries_icon_keywords_drama() },
	{ name: "theater", Icon: Theater, keywords: () => m.admin_libraries_icon_keywords_theater() },
	{ name: "laugh", Icon: Laugh, keywords: () => m.admin_libraries_icon_keywords_laugh() },
	{ name: "smile", Icon: Smile, keywords: () => m.admin_libraries_icon_keywords_smile() },
	{ name: "baby", Icon: Baby, keywords: () => m.admin_libraries_icon_keywords_baby() },
	{ name: "ghost", Icon: Ghost, keywords: () => m.admin_libraries_icon_keywords_ghost() },
	{ name: "skull", Icon: Skull, keywords: () => m.admin_libraries_icon_keywords_skull() },
	{ name: "heart", Icon: Heart, keywords: () => m.admin_libraries_icon_keywords_heart() },
	{ name: "star", Icon: Star, keywords: () => m.admin_libraries_icon_keywords_star() },
	{ name: "stars", Icon: Stars, keywords: () => m.admin_libraries_icon_keywords_stars() },
	{ name: "rocket", Icon: Rocket, keywords: () => m.admin_libraries_icon_keywords_rocket() },
	{ name: "telescope", Icon: Telescope, keywords: () => m.admin_libraries_icon_keywords_telescope() },
	{ name: "orbit", Icon: Orbit, keywords: () => m.admin_libraries_icon_keywords_orbit() },
	{ name: "atom", Icon: Atom, keywords: () => m.admin_libraries_icon_keywords_atom() },
	{ name: "bot", Icon: Bot, keywords: () => m.admin_libraries_icon_keywords_bot() },
	{ name: "cpu", Icon: Cpu, keywords: () => m.admin_libraries_icon_keywords_cpu() },
	{ name: "laptop", Icon: Laptop, keywords: () => m.admin_libraries_icon_keywords_laptop() },
	{ name: "smartphone", Icon: Smartphone, keywords: () => m.admin_libraries_icon_keywords_smartphone() },
	{ name: "sword", Icon: Sword, keywords: () => m.admin_libraries_icon_keywords_sword() },
	{ name: "swords", Icon: Swords, keywords: () => m.admin_libraries_icon_keywords_swords() },
	{ name: "shield", Icon: Shield, keywords: () => m.admin_libraries_icon_keywords_shield() },
	{ name: "zap", Icon: Zap, keywords: () => m.admin_libraries_icon_keywords_zap() },
	{ name: "flame", Icon: Flame, keywords: () => m.admin_libraries_icon_keywords_flame() },
	{ name: "bomb", Icon: Bomb, keywords: () => m.admin_libraries_icon_keywords_bomb() },
	{ name: "crosshair", Icon: Crosshair, keywords: () => m.admin_libraries_icon_keywords_crosshair() },
	{ name: "target", Icon: Target, keywords: () => m.admin_libraries_icon_keywords_target() },
	{ name: "siren", Icon: Siren, keywords: () => m.admin_libraries_icon_keywords_siren() },
	{ name: "search", Icon: Search, keywords: () => m.admin_libraries_icon_keywords_search() },
	{ name: "eye", Icon: Eye, keywords: () => m.admin_libraries_icon_keywords_eye() },
	{ name: "brain", Icon: Brain, keywords: () => m.admin_libraries_icon_keywords_brain() },
	{ name: "sparkles", Icon: Sparkles, keywords: () => m.admin_libraries_icon_keywords_sparkles() },
	{ name: "wand-sparkles", Icon: WandSparkles, keywords: () => m.admin_libraries_icon_keywords_wand_sparkles() },
	{ name: "crown", Icon: Crown, keywords: () => m.admin_libraries_icon_keywords_crown() },
	{ name: "castle", Icon: Castle, keywords: () => m.admin_libraries_icon_keywords_castle() },
	{ name: "landmark", Icon: Landmark, keywords: () => m.admin_libraries_icon_keywords_landmark() },
	{ name: "hourglass", Icon: Hourglass, keywords: () => m.admin_libraries_icon_keywords_hourglass() },
	{ name: "scroll", Icon: Scroll, keywords: () => m.admin_libraries_icon_keywords_scroll() },
	{ name: "book", Icon: Book, keywords: () => m.admin_libraries_icon_keywords_book() },
	{ name: "book-open", Icon: BookOpen, keywords: () => m.admin_libraries_icon_keywords_book_open() },
	{ name: "library", Icon: Library, keywords: () => m.admin_libraries_icon_keywords_library() },
	{ name: "library-big", Icon: LibraryBig, keywords: () => m.admin_libraries_icon_keywords_library_big() },
	{ name: "newspaper", Icon: Newspaper, keywords: () => m.admin_libraries_icon_keywords_newspaper() },
	{ name: "graduation-cap", Icon: GraduationCap, keywords: () => m.admin_libraries_icon_keywords_graduation_cap() },
	{ name: "briefcase", Icon: Briefcase, keywords: () => m.admin_libraries_icon_keywords_briefcase() },
	{ name: "users", Icon: Users, keywords: () => m.admin_libraries_icon_keywords_users() },
	{ name: "cake", Icon: Cake, keywords: () => m.admin_libraries_icon_keywords_cake() },
	{ name: "gift", Icon: Gift, keywords: () => m.admin_libraries_icon_keywords_gift() },
	{ name: "snowflake", Icon: Snowflake, keywords: () => m.admin_libraries_icon_keywords_snowflake() },
	{ name: "sun", Icon: Sun, keywords: () => m.admin_libraries_icon_keywords_sun() },
	{ name: "moon", Icon: Moon, keywords: () => m.admin_libraries_icon_keywords_moon() },
	{ name: "cloud", Icon: Cloud, keywords: () => m.admin_libraries_icon_keywords_cloud() },
	{ name: "cloud-rain", Icon: CloudRain, keywords: () => m.admin_libraries_icon_keywords_cloud_rain() },
	{ name: "wind", Icon: Wind, keywords: () => m.admin_libraries_icon_keywords_wind() },
	{ name: "rainbow", Icon: Rainbow, keywords: () => m.admin_libraries_icon_keywords_rainbow() },
	{ name: "flower", Icon: Flower, keywords: () => m.admin_libraries_icon_keywords_flower() },
	{ name: "leaf", Icon: Leaf, keywords: () => m.admin_libraries_icon_keywords_leaf() },
	{ name: "sprout", Icon: Sprout, keywords: () => m.admin_libraries_icon_keywords_sprout() },
	{ name: "globe", Icon: Globe, keywords: () => m.admin_libraries_icon_keywords_globe() },
	{ name: "languages", Icon: Languages, keywords: () => m.admin_libraries_icon_keywords_languages() },
	{ name: "map", Icon: MapIcon, keywords: () => m.admin_libraries_icon_keywords_map() },
	{ name: "compass", Icon: Compass, keywords: () => m.admin_libraries_icon_keywords_compass() },
	{ name: "mountain", Icon: Mountain, keywords: () => m.admin_libraries_icon_keywords_mountain() },
	{ name: "trees", Icon: Trees, keywords: () => m.admin_libraries_icon_keywords_trees() },
	{ name: "tree-pine", Icon: TreePine, keywords: () => m.admin_libraries_icon_keywords_tree_pine() },
	{ name: "tent", Icon: Tent, keywords: () => m.admin_libraries_icon_keywords_tent() },
	{ name: "dog", Icon: Dog, keywords: () => m.admin_libraries_icon_keywords_dog() },
	{ name: "cat", Icon: Cat, keywords: () => m.admin_libraries_icon_keywords_cat() },
	{ name: "bird", Icon: Bird, keywords: () => m.admin_libraries_icon_keywords_bird() },
	{ name: "fish", Icon: Fish, keywords: () => m.admin_libraries_icon_keywords_fish() },
	{ name: "bug", Icon: Bug, keywords: () => m.admin_libraries_icon_keywords_bug() },
	{ name: "car", Icon: Car, keywords: () => m.admin_libraries_icon_keywords_car() },
	{ name: "bike", Icon: Bike, keywords: () => m.admin_libraries_icon_keywords_bike() },
	{ name: "plane", Icon: Plane, keywords: () => m.admin_libraries_icon_keywords_plane() },
	{ name: "ship", Icon: Ship, keywords: () => m.admin_libraries_icon_keywords_ship() },
	{ name: "anchor", Icon: Anchor, keywords: () => m.admin_libraries_icon_keywords_anchor() },
	{ name: "train-front", Icon: TrainFront, keywords: () => m.admin_libraries_icon_keywords_train_front() },
	{ name: "gamepad-2", Icon: Gamepad2, keywords: () => m.admin_libraries_icon_keywords_gamepad_2() },
	{ name: "joystick", Icon: Joystick, keywords: () => m.admin_libraries_icon_keywords_joystick() },
	{ name: "puzzle", Icon: Puzzle, keywords: () => m.admin_libraries_icon_keywords_puzzle() },
	{ name: "dices", Icon: Dices, keywords: () => m.admin_libraries_icon_keywords_dices() },
	{ name: "trophy", Icon: Trophy, keywords: () => m.admin_libraries_icon_keywords_trophy() },
	{ name: "medal", Icon: Medal, keywords: () => m.admin_libraries_icon_keywords_medal() },
	{ name: "dumbbell", Icon: Dumbbell, keywords: () => m.admin_libraries_icon_keywords_dumbbell() },
	{ name: "palette", Icon: Palette, keywords: () => m.admin_libraries_icon_keywords_palette() },
	{ name: "paintbrush", Icon: Paintbrush, keywords: () => m.admin_libraries_icon_keywords_paintbrush() },
	{ name: "pizza", Icon: Pizza, keywords: () => m.admin_libraries_icon_keywords_pizza() },
	{ name: "chef-hat", Icon: ChefHat, keywords: () => m.admin_libraries_icon_keywords_chef_hat() },
	{ name: "coffee", Icon: Coffee, keywords: () => m.admin_libraries_icon_keywords_coffee() },
	{ name: "building", Icon: Building, keywords: () => m.admin_libraries_icon_keywords_building() },
	{ name: "factory", Icon: Factory, keywords: () => m.admin_libraries_icon_keywords_factory() },
	{ name: "sofa", Icon: Sofa, keywords: () => m.admin_libraries_icon_keywords_sofa() },
	{ name: "key", Icon: Key, keywords: () => m.admin_libraries_icon_keywords_key() },
	{ name: "lock", Icon: Lock, keywords: () => m.admin_libraries_icon_keywords_lock() },
	{ name: "gem", Icon: Gem, keywords: () => m.admin_libraries_icon_keywords_gem() },
	{ name: "clock", Icon: Clock, keywords: () => m.admin_libraries_icon_keywords_clock() },
];

const LUCIDE_PREFIX = "lucide:";
const UPLOAD_PREFIX = "upload:";
const WHITESPACE = /\s+/;
const DIACRITIC_MARKS = /\p{Diacritic}/gu;

const optionByName = new Map(LIBRARY_ICON_OPTIONS.map((option) => [option.name, option]));

/** Lowercase and without diacritics, so a query matches a keyword written with or without Polish letters. */
function foldForSearch(text: string): string {
	return text.normalize("NFD").replace(DIACRITIC_MARKS, "").toLowerCase();
}

/** Options whose name or keywords contain every word of the query. An empty query returns the whole list. */
export function filterLibraryIconOptions(query: string): readonly LibraryIconOption[] {
	const terms = foldForSearch(query).trim().split(WHITESPACE).filter(Boolean);
	if (terms.length === 0) return LIBRARY_ICON_OPTIONS;

	return LIBRARY_ICON_OPTIONS.filter((option) => {
		const text = foldForSearch(`${option.name} ${option.keywords()}`);

		return terms.every((term) => text.includes(term));
	});
}

/** The stored value for a built-in icon, e.g. `lucide:film`. */
export function lucideIconValue(name: string): string {
	return `${LUCIDE_PREFIX}${name}`;
}

/** The built-in icon for a stored `lucide:<name>` value. Undefined for uploads, null and names outside the list. */
export function lucideIconOf(icon: string | null): LucideIcon | undefined {
	if (icon === null || !icon.startsWith(LUCIDE_PREFIX)) return undefined;

	return optionByName.get(icon.slice(LUCIDE_PREFIX.length))?.Icon;
}

export function isUploadedIcon(icon: string | null): boolean {
	return icon?.startsWith(UPLOAD_PREFIX) ?? false;
}

/**
 * The `icon` field of an update body, or undefined when it must not be sent. Uploads are saved by their
 * own request, so an `upload:` value is never part of an update.
 */
export function iconUpdate(draft: string | null, saved: string | null): { icon: string | null } | undefined {
	if (draft === saved || isUploadedIcon(draft)) return undefined;

	return { icon: draft };
}
