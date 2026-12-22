import type {
	PrizeWheelConfig,
	WheelPrize,
} from "../../shared/widget-config.ts";
import { hasEnded, parseLocal, toLocal } from "./countdown.ts";

export type PrizeWheelSettings = PrizeWheelConfig & { enabled: boolean };

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_PRIZE_WHEEL: PrizeWheelSettings = {
	enabled: false,
	title: "Girá y ganá un descuento",
	message: "Usá el cupón que te toque al finalizar tu compra.",
	prizes: [
		{ label: "5% OFF", coupon: "", condition: "", slices: 3 },
		{ label: "10% OFF", coupon: "", condition: "", slices: 2 },
		{ label: "15% OFF", coupon: "", condition: "", slices: 1 },
	],
	emptySlices: 0,
	endsAt: null,
	delaySeconds: 5,
};

export const MAX_PRIZES = 6;
export const MIN_SLICES = 4;
export const MAX_SLICES = 12;
export const MAX_WHEEL_TITLE = 50;
export const MAX_WHEEL_MESSAGE = 140;
export const MAX_WHEEL_COUPON = 30;
export const MAX_WHEEL_DELAY = 60;
/** Longer names do not fit in a slice on a phone. */
export const MAX_PRIZE_LABEL = 14;
export const MAX_CONDITION = 90;

type PrizeRow = {
	label: string;
	coupon: string;
	condition: string;
	slices: string;
};

/** The form as text, to give back what was typed when something is wrong. */
export type PrizeWheelForm = {
	enabled: boolean;
	title: string;
	message: string;
	prizes: PrizeRow[];
	emptySlices: string;
	/** Argentine time, as `2027-01-10T23:59`. */
	endsAt: string;
	delaySeconds: string;
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

const EMPTY_ROW: PrizeRow = {
	label: "",
	coupon: "",
	condition: "",
	slices: "",
};

const withSpareRows = (prizes: PrizeRow[]) =>
	Array.from({ length: MAX_PRIZES }, (_, index) => prizes[index] ?? EMPTY_ROW);

export function readPrizeWheelForm(
	body: Record<string, unknown>,
): PrizeWheelForm {
	return {
		enabled: body.enabled === "on",
		title: text(body.title),
		message: text(body.message),
		prizes: Array.from({ length: MAX_PRIZES }, (_, index) => ({
			label: text(body[`label${index}`]),
			coupon: text(body[`coupon${index}`]),
			condition: text(body[`condition${index}`]),
			slices: text(body[`slices${index}`]),
		})),
		emptySlices: text(body.emptySlices),
		endsAt: text(body.endsAt),
		delaySeconds: text(body.delaySeconds),
	};
}

export const prizeWheelForm = (
	settings: PrizeWheelSettings,
): PrizeWheelForm => ({
	enabled: settings.enabled,
	title: settings.title,
	message: settings.message,
	prizes: withSpareRows(
		settings.prizes.map((prize) => ({
			...prize,
			slices: String(prize.slices),
		})),
	),
	emptySlices: String(settings.emptySlices),
	endsAt: settings.endsAt ? toLocal(new Date(settings.endsAt)) : "",
	delaySeconds: String(settings.delaySeconds),
});

export const totalSlices = ({
	prizes,
	emptySlices,
}: Pick<PrizeWheelConfig, "prizes" | "emptySlices">) =>
	prizes.reduce((sum, { slices }) => sum + slices, emptySlices);

/** Whether shoppers get the wheel. The popup gives way to it. */
export const isWheelActive = (
	settings: PrizeWheelSettings | null,
): settings is PrizeWheelSettings =>
	settings?.enabled === true && !hasEnded(settings);

function parsePrize(
	row: PrizeRow,
	enabled: boolean,
): { prize: WheelPrize } | { error: string } {
	const { label, coupon, condition } = row;
	if (!label) return { error: "falta el nombre." };
	if (label.length > MAX_PRIZE_LABEL) {
		return {
			error: `el nombre puede tener hasta ${MAX_PRIZE_LABEL} caracteres.`,
		};
	}
	if (!coupon && enabled) {
		return { error: "falta el código del cupón." };
	}
	if (coupon.length > MAX_WHEEL_COUPON || /\s/.test(coupon)) {
		return {
			error: `el cupón va sin espacios y puede tener hasta ${MAX_WHEEL_COUPON} caracteres.`,
		};
	}
	if (condition.length > MAX_CONDITION) {
		return {
			error: `las condiciones pueden tener hasta ${MAX_CONDITION} caracteres.`,
		};
	}
	const slices = Number(row.slices);
	if (!/^\d{1,2}$/.test(row.slices) || slices < 1) {
		return { error: "las porciones tienen que ser un número entero desde 1." };
	}
	return { prize: { label, coupon, condition, slices } };
}

export function parsePrizeWheelForm(
	form: PrizeWheelForm,
): { settings: PrizeWheelSettings } | { error: string } {
	const { enabled, title, message } = form;
	if (!title) return { error: "Escribí el título de la ruleta." };
	if (title.length > MAX_WHEEL_TITLE) {
		return {
			error: `El título puede tener hasta ${MAX_WHEEL_TITLE} caracteres.`,
		};
	}
	if (message.length > MAX_WHEEL_MESSAGE) {
		return {
			error: `El texto puede tener hasta ${MAX_WHEEL_MESSAGE} caracteres.`,
		};
	}

	const prizes: WheelPrize[] = [];
	for (const [index, row] of form.prizes.entries()) {
		if (!row.label && !row.coupon && !row.condition && !row.slices) continue;
		const name = `Premio ${index + 1}`;
		const result = parsePrize(row, enabled);
		if ("error" in result) return { error: `${name}: ${result.error}` };
		const { prize } = result;
		// One coupon under two names would promise something it does not give.
		if (
			prize.coupon &&
			prizes.some(
				({ coupon }) => coupon.toUpperCase() === prize.coupon.toUpperCase(),
			)
		) {
			return {
				error: `${name}: ese cupón ya está en otro premio. Para que salga más seguido, sumale porciones.`,
			};
		}
		prizes.push(prize);
	}
	if (prizes.length === 0) return { error: "Cargá al menos un premio." };

	if (!/^\d{1,2}$/.test(form.emptySlices)) {
		return {
			error:
				"Las porciones sin premio tienen que ser un número entero desde 0.",
		};
	}
	const emptySlices = Number(form.emptySlices);
	const total = totalSlices({ prizes, emptySlices });
	if (total < MIN_SLICES || total > MAX_SLICES) {
		return {
			error: `La ruleta tiene que tener entre ${MIN_SLICES} y ${MAX_SLICES} porciones en total, y ahora suma ${total}.`,
		};
	}

	const endsAt = form.endsAt ? parseLocal(form.endsAt) : null;
	if (form.endsAt && !endsAt) {
		return { error: "No reconocemos la fecha de fin." };
	}
	const delaySeconds = Number(form.delaySeconds);
	if (!/^\d{1,2}$/.test(form.delaySeconds) || delaySeconds > MAX_WHEEL_DELAY) {
		return {
			error: `La espera tiene que ser un número entero entre 0 y ${MAX_WHEEL_DELAY}.`,
		};
	}
	if (enabled && hasEnded({ endsAt })) {
		return { error: "La fecha de fin ya pasó. Elegí una posterior." };
	}
	return {
		settings: {
			enabled,
			title,
			message,
			prizes,
			emptySlices,
			endsAt,
			delaySeconds,
		},
	};
}
