import type {
	BannerPlacement,
	FreeShippingConfig,
} from "../../shared/widget-config.ts";

export type FreeShippingSettings = Omit<FreeShippingConfig, "minAmount"> & {
	enabled: boolean;
	/** `null` until the store enters it. There is no safe default to announce. */
	minAmount: number | null;
};

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_FREE_SHIPPING: FreeShippingSettings = {
	enabled: false,
	minAmount: null,
	scope: "",
	placement: "bar",
};

export const MAX_SCOPE = 25;
const MAX_AMOUNT = 9_999_999_999;

/** The form as text, to give back what was typed when something is wrong. */
export type FreeShippingForm = {
	enabled: boolean;
	minAmount: string;
	scope: string;
	placement: string;
};

const text = (value: unknown) =>
	typeof value === "string" ? value.trim() : "";

export function readFreeShippingForm(
	body: Record<string, unknown>,
): FreeShippingForm {
	return {
		enabled: body.enabled === "on",
		minAmount: text(body.minAmount),
		scope: text(body.scope),
		placement: text(body.placement),
	};
}

export const freeShippingForm = (
	settings: FreeShippingSettings,
): FreeShippingForm => ({
	...settings,
	minAmount: settings.minAmount === null ? "" : String(settings.minAmount),
});

export function parseFreeShippingForm({
	enabled,
	scope,
	placement,
	...form
}: FreeShippingForm): { settings: FreeShippingSettings } | { error: string } {
	const minAmount = form.minAmount === "" ? null : Number(form.minAmount);
	if (minAmount === null && enabled) {
		return { error: "Cargá el monto mínimo para mostrar el widget." };
	}
	if (
		minAmount !== null &&
		!(/^\d+(\.\d{1,2})?$/.test(form.minAmount) && minAmount > 0)
	) {
		return { error: "El monto mínimo tiene que ser un número mayor que 0." };
	}
	if (minAmount !== null && minAmount > MAX_AMOUNT) {
		return { error: "El monto mínimo es demasiado grande." };
	}
	if (scope.length > MAX_SCOPE) {
		return {
			error: `La aclaración puede tener hasta ${MAX_SCOPE} caracteres.`,
		};
	}
	if (!isPlacement(placement)) {
		return { error: "Elegí dónde se muestra." };
	}
	return { settings: { enabled, minAmount, scope, placement } };
}

const isPlacement = (value: string): value is BannerPlacement =>
	["bar", "product", "both"].includes(value);
