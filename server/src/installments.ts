export type InstallmentsSettings = {
	enabled: boolean;
	count: number;
	minPrice: number;
};

/** What the form shows before the store saves anything. The widget starts off. */
export const DEFAULT_INSTALLMENTS: InstallmentsSettings = {
	enabled: false,
	count: 3,
	minPrice: 0,
};

export const MIN_COUNT = 2;
export const MAX_COUNT = 24;
const MAX_PRICE = 9_999_999_999;

export function parseInstallmentsForm(
	form: Record<string, unknown>,
): { settings: InstallmentsSettings } | { error: string } {
	const count = Number(form.count);
	if (!Number.isInteger(count) || count < MIN_COUNT || count > MAX_COUNT) {
		return {
			error: `La cantidad de cuotas tiene que ser un número entero entre ${MIN_COUNT} y ${MAX_COUNT}.`,
		};
	}

	const minPrice = Number(form.minPrice || 0);
	if (!Number.isFinite(minPrice) || minPrice < 0 || minPrice > MAX_PRICE) {
		return { error: "El precio mínimo tiene que ser un número positivo." };
	}

	return { settings: { enabled: form.enabled === "on", count, minPrice } };
}
