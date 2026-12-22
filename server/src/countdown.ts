import type {
	BannerPlacement,
	CountdownBannerConfig,
} from "../../shared/widget-config.ts";

export type CountdownBannerSettings = CountdownBannerConfig & {
	enabled: boolean;
};

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_COUNTDOWN_BANNER: CountdownBannerSettings = {
	enabled: false,
	message: "Oferta por tiempo limitado",
	endsAt: null,
	coupon: "",
	placement: "bar",
};

/** The bar is cut off at 15% of the screen height, so the text has to be short. */
export const MAX_MESSAGE = 60;
export const MAX_COUPON = 15;

// Argentina has no daylight saving time.
const UTC_OFFSET = "-03:00";
const UTC_OFFSET_MS = -3 * 60 * 60 * 1000;

/** The form as text, to give back what was typed when something is wrong. */
export type CountdownBannerForm = {
	enabled: boolean;
	message: string;
	/** Argentine time, as `2027-01-10T23:59`. */
	endsAt: string;
	coupon: string;
	placement: string;
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

export function readCountdownBannerForm(
	body: Record<string, unknown>,
): CountdownBannerForm {
	return {
		enabled: body.enabled === "on",
		message: text(body.message),
		endsAt: text(body.endsAt),
		coupon: text(body.coupon),
		placement: text(body.placement),
	};
}

export function countdownBannerForm(
	settings: CountdownBannerSettings,
): CountdownBannerForm {
	return {
		...settings,
		endsAt: settings.endsAt ? toLocal(new Date(settings.endsAt)) : "",
	};
}

export const hasEnded = ({ endsAt }: { endsAt: string | null }) =>
	endsAt !== null && Date.parse(endsAt) <= Date.now();

export function parseCountdownBannerForm(
	form: CountdownBannerForm,
): { settings: CountdownBannerSettings } | { error: string } {
	const { enabled, message, coupon, placement } = form;
	if (!message) return { error: "Escribí el texto del banner." };
	if (message.length > MAX_MESSAGE) {
		return { error: `El texto puede tener hasta ${MAX_MESSAGE} caracteres.` };
	}

	const endsAt = form.endsAt ? parseLocal(form.endsAt) : null;
	if (form.endsAt && !endsAt) {
		return { error: "No reconocemos la fecha de fin." };
	}

	if (coupon.length > MAX_COUPON || /\s/.test(coupon)) {
		return {
			error: `El cupón va sin espacios y puede tener hasta ${MAX_COUPON} caracteres.`,
		};
	}
	if (!isPlacement(placement)) {
		return { error: "Elegí dónde se muestra el banner." };
	}

	const settings = { enabled, message, endsAt, coupon, placement };
	if (enabled && hasEnded(settings)) {
		return { error: "La fecha de fin ya pasó. Elegí una posterior." };
	}
	return { settings };
}

const isPlacement = (value: string): value is BannerPlacement =>
	["bar", "product", "both"].includes(value);

/** Argentine time, as `2027-01-10T23:59`. */
export const toLocal = (date: Date) =>
	new Date(date.getTime() + UTC_OFFSET_MS).toISOString().slice(0, 16);

export function parseLocal(value: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
	const date = new Date(`${value}:00${UTC_OFFSET}`);
	// Dates such as February 31 roll over to another day.
	if (Number.isNaN(date.getTime()) || toLocal(date) !== value) return null;
	return date.toISOString();
}
