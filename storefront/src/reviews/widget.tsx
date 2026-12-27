import type {
	DynamicSlot,
	NubeSDK,
	ProductDetails,
} from "@tiendanube/nube-sdk-types";
import type {
	ProductReviews,
	ReviewsConfig,
} from "../../../shared/widget-config.ts";
import { currentProduct } from "../scope.ts";
import {
	type Draft,
	type FormStatus,
	RatingSummary,
	ReviewsSection,
} from "./section.tsx";

const SUMMARY_SLOT = "after_product_detail_name";
const PREFERRED_SLOT = "before_product_detail_related_products";
/** Every page has it, but some themes put it inside the footer. */
const FALLBACK_SLOT = "before_footer";
type SectionSlot = typeof PREFERRED_SLOT | typeof FALLBACK_SLOT | DynamicSlot;

const emptyDraft = (): Draft => ({
	rating: 0,
	author: "",
	email: "",
	comment: "",
});

export async function startReviews(
	nube: NubeSDK,
	pendingConfig: Promise<ReviewsConfig | null>,
	serverUrl: string,
) {
	const config = await pendingConfig;
	if (!config) return;

	const { acceptNew } = config;
	const storeId = nube.getState().store.id;
	let sectionSlot: SectionSlot | null = null;
	let summaryShown = false;
	/** Changes with every page, so that late answers for another one are dropped. */
	let visit = 0;
	let status: FormStatus = "closed";
	let error: string | null = null;
	let draft = emptyDraft();

	const clear = () => {
		if (summaryShown) nube.clearSlot(SUMMARY_SLOT);
		if (sectionSlot) nube.clearSlot(sectionSlot);
		summaryShown = false;
		sectionSlot = null;
	};

	const update = async () => {
		clear();
		visit += 1;
		const current = visit;
		status = "closed";
		error = null;
		draft = emptyDraft();
		const product = currentProduct(nube.getState());
		if (!product) return;

		const [data, slot] = await Promise.all([
			fetchReviews(serverUrl, storeId, product.id),
			findSlot(nube),
		]);
		if (current !== visit || (data.count === 0 && !acceptNew)) return;

		const render = () => {
			if (current !== visit) return;
			sectionSlot = slot;
			nube.render(
				slot,
				<ReviewsSection
					data={data}
					acceptNew={acceptNew}
					status={status}
					draft={draft}
					error={error}
					onOpen={() => {
						status = "open";
						render();
					}}
					// Not drawn again: the field already shows what is typed.
					onEdit={(field, value) => {
						draft[field] = value;
					}}
					onRate={(rating) => {
						draft.rating = rating;
						render();
					}}
					onSend={send}
				/>,
			);
		};

		const send = async () => {
			if (status !== "open") return;
			status = "sending";
			error = null;
			render();
			const problem = await sendReview(serverUrl, storeId, product, draft);
			if (current !== visit) return;
			status = problem === null ? "sent" : "open";
			error = problem;
			render();
		};

		if (data.count > 0) {
			nube.render(SUMMARY_SLOT, <RatingSummary {...data} />);
			summaryShown = true;
		}
		render();
	};

	const refresh = () =>
		update().catch((reason) =>
			console.warn("[widgets] No se pudieron mostrar las reseñas", reason),
		);
	nube.on("location:updated", refresh);
	await refresh();
}

/**
 * Before the related products, or after the last section when there are none.
 * Themes made of sections, such as Ipanema, only have the dynamic slots.
 */
async function findSlot(nube: NubeSDK): Promise<SectionSlot> {
	try {
		const slots = await nube.api.getAvailableSlots().getAll();
		if (slots.static.some(({ slotId }) => slotId === PREFERRED_SLOT)) {
			return PREFERRED_SLOT;
		}
		const sections = slots.dynamic.toSorted(
			(a, b) => a.sectionIndex - b.sectionIndex,
		);
		const slot =
			sections.find(
				({ type, sectionType }) =>
					type === "before_dynamic_section" &&
					sectionType === "related-products",
			) ?? sections.findLast(({ type }) => type === "after_dynamic_section");
		return slot ?? FALLBACK_SLOT;
	} catch {
		return FALLBACK_SLOT;
	}
}

async function fetchReviews(
	serverUrl: string,
	storeId: number,
	productId: number,
): Promise<ProductReviews> {
	const response = await fetch(
		`${serverUrl}/widget/reviews/${storeId}/${productId}`,
	);
	if (!response.ok) throw new Error(`HTTP ${response.status}`);
	return await response.json();
}

/** The problem to show, or `null` when the server took the review. */
async function sendReview(
	serverUrl: string,
	storeId: number,
	product: ProductDetails,
	{ rating, author, email, comment }: Draft,
): Promise<string | null> {
	const failed = "No pudimos enviar tu reseña. Probá de nuevo.";
	try {
		const response = await fetch(`${serverUrl}/widget/reviews/${storeId}`, {
			method: "POST",
			body: new URLSearchParams({
				productId: String(product.id),
				productName: Object.values(product.name).find(Boolean) ?? "",
				rating: String(rating),
				author,
				email,
				comment,
			}),
		});
		if (response.ok) return null;
		const body = await response.json().catch(() => null);
		return typeof body?.error === "string" ? body.error : failed;
	} catch {
		return failed;
	}
}
