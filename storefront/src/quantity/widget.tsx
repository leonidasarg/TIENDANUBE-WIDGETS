import type { NubeSDK } from "@tiendanube/nube-sdk-types";
import type { QuantityPromoConfig } from "../../../shared/widget-config.ts";
import { type AddStatus, QuantityCard } from "./card.tsx";
import {
	type SelectedVariant,
	quantityOffer,
	readSelectedVariant,
} from "./offer.ts";

type CartItem = { product_id: number; variant_id: number; quantity: number };

const SLOT = "before_product_detail_add_to_cart";
/** Gives the button back if the store never answers. */
const ADD_TIMEOUT = 10_000;

export async function startQuantityPromo(
	nube: NubeSDK,
	pendingConfig: Promise<QuantityPromoConfig | null>,
) {
	let config: QuantityPromoConfig | null = null;
	let variant: SelectedVariant | null = null;
	let chosen: number | null = null;
	let status: AddStatus = "idle";
	let timeout: ReturnType<typeof setTimeout> | undefined;
	let shown: string | null = null;
	// What the add button sends. Kept here so that a click always uses what is
	// on screen, even if NubeSDK holds on to the handler of an earlier render.
	let item: CartItem | null = null;

	const update = () => {
		if (!config) return;
		const offer = quantityOffer(nube.getState(), variant, config);
		if (!offer) {
			if (shown !== null) nube.clearSlot(SLOT);
			shown = null;
			item = null;
			return;
		}

		const { options, productId, variantId } = offer;
		// Start on the first highlighted option, or else on the first discount.
		const current =
			options.find(({ quantity }) => quantity === chosen) ??
			options.find(({ label }) => label !== "") ??
			options[1];
		item = {
			product_id: productId,
			variant_id: variantId,
			quantity: current.quantity,
		};
		const next = JSON.stringify([offer, current.quantity, status]);
		if (next === shown) return;
		shown = next;

		nube.render(
			SLOT,
			<QuantityCard
				options={options}
				selected={current.quantity}
				status={status}
				onSelect={(quantity) => {
					chosen = quantity;
					if (status !== "adding") status = "idle";
					update();
				}}
				onAdd={add}
				onViewCart={() => nube.getBrowserAPIs().navigate("/comprar/")}
			/>,
		);
	};

	const add = () => {
		if (status === "adding" || !item) return;
		const items = [item];
		setStatus("adding");
		timeout = setTimeout(() => setStatus("failed"), ADD_TIMEOUT);
		nube.send("cart:add", () => ({ cart: { items } }));
	};

	const setStatus = (next: AddStatus) => {
		clearTimeout(timeout);
		status = next;
		update();
	};

	// These also fire for the theme's own button. Only answer to ours.
	nube.on("cart:add:success", () => {
		if (status !== "adding") return;
		setStatus("added");
		// Stores without a quick cart ignore this. The card has its own button.
		nube.send("cart:open");
	});
	nube.on("cart:add:fail", () => {
		if (status === "adding") setStatus("failed");
	});

	// Listen before the configuration arrives: the store may announce the
	// initial variant while the request is still on its way.
	nube.on("product:variant_selected", ({ eventPayload }) => {
		variant = readSelectedVariant(eventPayload);
		if (status !== "adding") status = "idle";
		update();
	});
	nube.on("location:updated", () => {
		// The page may have changed its slots, so render again.
		shown = null;
		chosen = null;
		setStatus("idle");
	});

	config = await pendingConfig;
	update();
}
