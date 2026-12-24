import type {
	SliderVideo,
	VideoFormat,
	VideoSliderConfig,
} from "../../shared/widget-config.ts";
import { parseScope, scopeText } from "./scope.ts";

export type VideoSliderSettings = VideoSliderConfig & { enabled: boolean };

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_VIDEO_SLIDER: VideoSliderSettings = {
	enabled: false,
	title: "Mirá nuestros videos",
	format: "horizontal",
	videos: [],
};

export const MAX_VIDEOS = 12;
export const MAX_SLIDER_TITLE = 60;
export const MAX_VIDEO_TITLE = 60;
const MAX_LINK = 500;
const SPARE_ROWS = 3;

type VideoRow = {
	link: string;
	title: string;
	poster: string;
	scope: string;
};

/** The form as text, to give back what was typed when something is wrong. */
export type VideoSliderForm = {
	enabled: boolean;
	title: string;
	format: string;
	videos: VideoRow[];
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

const withSpareRows = (videos: VideoRow[]) => [
	...videos,
	...Array.from(
		{ length: Math.min(SPARE_ROWS, MAX_VIDEOS - videos.length) },
		() => ({ link: "", title: "", poster: "", scope: "" }),
	),
];

export function readVideoSliderForm(
	body: Record<string, unknown>,
): VideoSliderForm {
	const videos = Array.from({ length: MAX_VIDEOS }, (_, index) => ({
		link: text(body[`link${index}`]),
		title: text(body[`title${index}`]),
		poster: text(body[`poster${index}`]),
		scope: text(body[`scope${index}`]),
	})).filter((row) => row.link || row.title || row.poster || row.scope);
	return {
		enabled: body.enabled === "on",
		title: text(body.title),
		format: text(body.format),
		videos: withSpareRows(videos),
	};
}

function linkOf(video: SliderVideo): string {
	if (video.type === "youtube") {
		return `https://www.youtube.com/watch?v=${video.id}`;
	}
	if (video.type === "instagram") {
		return `https://www.instagram.com/reel/${video.id}/`;
	}
	return video.src;
}

export const videoSliderForm = ({
	videos,
	...settings
}: VideoSliderSettings): VideoSliderForm => ({
	...settings,
	videos: withSpareRows(
		videos.map((video) => ({
			link: linkOf(video),
			title: video.title,
			poster: video.type === "file" ? (video.poster ?? "") : "",
			scope: scopeText(video),
		})),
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

/** `null` when the link belongs to Instagram but not to a post. */
function instagramId(url: URL): string | null {
	// The name of the account can come first: /bodega/reel/DhUFHRIBttP/
	const id = /^(?:\/[\w.]+)?\/(?:reels?|p|tv)\/([\w-]{5,40})(?:\/|$)/.exec(
		url.pathname,
	)?.[1];
	return id && !/^\/share\//.test(url.pathname) ? id : null;
}

function parseVideo({
	link,
	title,
	poster,
	scope,
}: VideoRow): { video: SliderVideo } | { error: string } {
	if (!link) return { error: "falta el link." };
	if (title.length > MAX_VIDEO_TITLE) {
		return {
			error: `el título puede tener hasta ${MAX_VIDEO_TITLE} caracteres.`,
		};
	}
	const target = parseScope(scope);
	if ("error" in target) return target;
	const url = link.length > MAX_LINK ? null : parseHttps(link);
	if (!url) return { error: "no reconocemos el link." };

	if (isHost(url, "youtu.be") || isHost(url, "youtube.com")) {
		const id = youtubeId(url);
		return id
			? { video: { type: "youtube", id, title, ...target.scope } }
			: { error: "el link de YouTube tiene que ser de un video." };
	}
	if (isHost(url, "instagram.com")) {
		const id = instagramId(url);
		return id
			? { video: { type: "instagram", id, title, ...target.scope } }
			: {
					error:
						"el link de Instagram tiene que ser de un reel o una publicación, como instagram.com/reel/…. Abrilo en el navegador y copiá esa dirección.",
				};
	}
	if (!/\.(mp4|m3u8)$/i.test(url.pathname)) {
		return {
			error:
				"el link tiene que ser de YouTube, de Instagram o de un archivo .mp4. Los de TikTok y Vimeo no se pueden mostrar.",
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
			...target.scope,
		},
	};
}

const isFormat = (value: string): value is VideoFormat =>
	value === "horizontal" || value === "vertical";

export function parseVideoSliderForm(
	form: VideoSliderForm,
): { settings: VideoSliderSettings } | { error: string } {
	const { enabled, title, format } = form;
	if (title.length > MAX_SLIDER_TITLE) {
		return {
			error: `El título puede tener hasta ${MAX_SLIDER_TITLE} caracteres.`,
		};
	}
	if (!isFormat(format)) return { error: "Elegí el formato de los videos." };

	const videos: SliderVideo[] = [];
	const seen = new Set<string>();
	for (const [index, row] of form.videos.entries()) {
		if (!row.link && !row.title && !row.poster && !row.scope) continue;
		const name = `Video ${index + 1}`;
		const result = parseVideo(row);
		if ("error" in result) return { error: `${name}: ${result.error}` };
		const { video } = result;
		const key = linkOf(video);
		if (seen.has(key)) return { error: `${name}: ya está en la lista.` };
		seen.add(key);
		videos.push(video);
	}
	if (enabled && videos.length === 0) {
		return { error: "Cargá al menos un video para mostrar el widget." };
	}
	return { settings: { enabled, title, format, videos } };
}
