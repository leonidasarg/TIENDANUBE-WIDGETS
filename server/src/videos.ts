import type {
	SliderVideo,
	VideoFormat,
	VideoPosition,
	VideoSliderConfig,
} from "../../shared/widget-config.ts";

export type VideoSliderSettings = VideoSliderConfig & { enabled: boolean };

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_VIDEO_SLIDER: VideoSliderSettings = {
	enabled: false,
	title: "Mirá nuestros videos",
	format: "horizontal",
	position: "bottom",
	videos: [],
};

export const MAX_VIDEOS = 12;
export const MAX_SLIDER_TITLE = 60;
export const MAX_VIDEO_TITLE = 60;
const MAX_LINK = 500;
const SPARE_ROWS = 3;

type VideoRow = { link: string; title: string; poster: string };

/** The form as text, to give back what was typed when something is wrong. */
export type VideoSliderForm = {
	enabled: boolean;
	title: string;
	format: string;
	position: string;
	videos: VideoRow[];
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

const withSpareRows = (videos: VideoRow[]) => [
	...videos,
	...Array.from(
		{ length: Math.min(SPARE_ROWS, MAX_VIDEOS - videos.length) },
		() => ({ link: "", title: "", poster: "" }),
	),
];

export function readVideoSliderForm(
	body: Record<string, unknown>,
): VideoSliderForm {
	const videos = Array.from({ length: MAX_VIDEOS }, (_, index) => ({
		link: text(body[`link${index}`]),
		title: text(body[`title${index}`]),
		poster: text(body[`poster${index}`]),
	})).filter((row) => row.link || row.title || row.poster);
	return {
		enabled: body.enabled === "on",
		title: text(body.title),
		format: text(body.format),
		position: text(body.position),
		videos: withSpareRows(videos),
	};
}

export const videoSliderForm = ({
	videos,
	...settings
}: VideoSliderSettings): VideoSliderForm => ({
	...settings,
	videos: withSpareRows(
		videos.map((video) =>
			video.type === "youtube"
				? {
						link: `https://www.youtube.com/watch?v=${video.id}`,
						title: video.title,
						poster: "",
					}
				: { link: video.src, title: video.title, poster: video.poster ?? "" },
		),
	),
});

function parseHttps(link: string): URL | null {
	try {
		// Links copied by hand often come without the protocol.
		const url = new URL(/^[a-z]+:/i.test(link) ? link : `https://${link}`);
		return url.protocol === "https:" || url.protocol === "http:" ? url : null;
	} catch {
		return null;
	}
}

const isHost = ({ hostname }: URL, domain: string) =>
	hostname === domain || hostname.endsWith(`.${domain}`);

/** `null` when the link belongs to YouTube but not to a video. */
function youtubeId(url: URL): string | null {
	const [first, second] = url.pathname.split("/").filter(Boolean);
	const id = isHost(url, "youtu.be")
		? first
		: ["shorts", "embed", "live"].includes(first)
			? second
			: url.searchParams.get("v");
	return id && /^[\w-]{11}$/.test(id) ? id : null;
}

function parseVideo({
	link,
	title,
	poster,
}: VideoRow): { video: SliderVideo } | { error: string } {
	if (!link) return { error: "falta el link." };
	if (title.length > MAX_VIDEO_TITLE) {
		return {
			error: `el título puede tener hasta ${MAX_VIDEO_TITLE} caracteres.`,
		};
	}
	const url = link.length > MAX_LINK ? null : parseHttps(link);
	if (!url) return { error: "no reconocemos el link." };

	if (isHost(url, "youtu.be") || isHost(url, "youtube.com")) {
		const id = youtubeId(url);
		return id
			? { video: { type: "youtube", id, title } }
			: { error: "el link de YouTube tiene que ser de un video." };
	}
	if (!/\.(mp4|m3u8)$/i.test(url.pathname)) {
		return {
			error:
				"el link tiene que ser de YouTube o de un archivo .mp4. Los de Instagram, TikTok y Vimeo no se pueden mostrar.",
		};
	}
	if (url.protocol !== "https:") {
		return { error: "el link del archivo tiene que empezar con https://." };
	}
	const cover = poster ? parseHttps(poster) : null;
	if (
		poster &&
		(cover?.protocol !== "https:" || cover.href.length > MAX_LINK)
	) {
		return { error: "la portada tiene que ser un link https:// a una imagen." };
	}
	return {
		video: {
			type: "file",
			src: url.href as `https://${string}`,
			poster: cover ? (cover.href as `https://${string}`) : null,
			title,
		},
	};
}

const isFormat = (value: string): value is VideoFormat =>
	value === "horizontal" || value === "vertical";
const isPosition = (value: string): value is VideoPosition =>
	value === "top" || value === "bottom";

export function parseVideoSliderForm(
	form: VideoSliderForm,
): { settings: VideoSliderSettings } | { error: string } {
	const { enabled, title, format, position } = form;
	if (title.length > MAX_SLIDER_TITLE) {
		return {
			error: `El título puede tener hasta ${MAX_SLIDER_TITLE} caracteres.`,
		};
	}
	if (!isFormat(format)) return { error: "Elegí el formato de los videos." };
	if (!isPosition(position)) return { error: "Elegí dónde se muestra." };

	const videos: SliderVideo[] = [];
	const seen = new Set<string>();
	for (const [index, row] of form.videos.entries()) {
		if (!row.link && !row.title && !row.poster) continue;
		const name = `Video ${index + 1}`;
		const result = parseVideo(row);
		if ("error" in result) return { error: `${name}: ${result.error}` };
		const { video } = result;
		const key = video.type === "youtube" ? video.id : video.src;
		if (seen.has(key)) return { error: `${name}: ya está en la lista.` };
		seen.add(key);
		videos.push(video);
	}
	if (enabled && videos.length === 0) {
		return { error: "Cargá al menos un video para mostrar el widget." };
	}
	return { settings: { enabled, title, format, position, videos } };
}
