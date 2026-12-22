import type { CouponPopupConfig } from "../../shared/widget-config.ts";
import { hasEnded, parseLocal, toLocal } from "./countdown.ts";

export type CouponPopupSettings = CouponPopupConfig & { enabled: boolean };

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_COUPON_POPUP: CouponPopupSettings = {
	enabled: false,
	title: "Tenemos un cupón para vos",
	message: "Copialo y usalo al finalizar tu compra.",
	coupon: "",
	endsAt: null,
	delaySeconds: 5,
};

export const MAX_POPUP_TITLE = 50;
export const MAX_POPUP_MESSAGE = 140;
export const MAX_POPUP_COUPON = 30;
export const MAX_DELAY = 60;

/** The form as text, to give back what was typed when something is wrong. */
export type CouponPopupForm = {
	enabled: boolean;
	title: string;
	message: string;
	coupon: string;
	/** Argentine time, as `2027-01-10T23:59`. */
	endsAt: string;
	delaySeconds: string;
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

export function readCouponPopupForm(
	body: Record<string, unknown>,
): CouponPopupForm {
	return {
		enabled: body.enabled === "on",
		title: text(body.title),
		message: text(body.message),
		coupon: text(body.coupon),
		endsAt: text(body.endsAt),
		delaySeconds: text(body.delaySeconds),
	};
}

export const couponPopupForm = (
	settings: CouponPopupSettings,
): CouponPopupForm => ({
	...settings,
	endsAt: settings.endsAt ? toLocal(new Date(settings.endsAt)) : "",
	delaySeconds: String(settings.delaySeconds),
});

export function parseCouponPopupForm(
	form: CouponPopupForm,
): { settings: CouponPopupSettings } | { error: string } {
	const { enabled, title, message, coupon } = form;
	if (!title) return { error: "Escribí el título del popup." };
	if (title.length > MAX_POPUP_TITLE) {
		return {
			error: `El título puede tener hasta ${MAX_POPUP_TITLE} caracteres.`,
		};
	}
	if (message.length > MAX_POPUP_MESSAGE) {
		return {
			error: `El texto puede tener hasta ${MAX_POPUP_MESSAGE} caracteres.`,
		};
	}

	if (!coupon && enabled) {
		return { error: "Cargá el código del cupón para mostrar el popup." };
	}
	if (coupon.length > MAX_POPUP_COUPON || /\s/.test(coupon)) {
		return {
			error: `El cupón va sin espacios y puede tener hasta ${MAX_POPUP_COUPON} caracteres.`,
		};
	}

	const endsAt = form.endsAt ? parseLocal(form.endsAt) : null;
	if (form.endsAt && !endsAt) {
		return { error: "No reconocemos la fecha de fin." };
	}

	const delaySeconds = Number(form.delaySeconds);
	if (!/^\d{1,2}$/.test(form.delaySeconds) || delaySeconds > MAX_DELAY) {
		return {
			error: `La espera tiene que ser un número entero entre 0 y ${MAX_DELAY}.`,
		};
	}

	if (enabled && hasEnded({ endsAt })) {
		return { error: "La fecha de fin ya pasó. Elegí una posterior." };
	}
	return {
		settings: { enabled, title, message, coupon, endsAt, delaySeconds },
	};
}
