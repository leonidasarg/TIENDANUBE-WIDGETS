import postgres from "postgres";
import type { SliderVideo } from "../../shared/widget-config.ts";
import type { ProductReviews } from "../../shared/widget-config.ts";
import type { CountdownBannerSettings } from "./countdown.ts";
import type { FaqSettings } from "./faq.ts";
import type { InstallmentsSettings } from "./installments.ts";
import type { CouponPopupSettings } from "./popup.ts";
import type { QuantityPromoSettings } from "./quantity.ts";
import {
	ADMIN_PAGE_REVIEWS,
	MAX_PENDING,
	type NewReview,
	PRODUCT_PAGE_REVIEWS,
	type ReviewSettings,
	type StoredReview,
} from "./reviews.ts";
import type { FreeShippingSettings } from "./shipping.ts";
import type { SizeGuideSettings } from "./sizes.ts";
import type { VideoSliderSettings } from "./videos.ts";
import type { PrizeWheelSettings } from "./wheel.ts";

export type Installation = {
	storeId: string;
	accessTokenEncrypted: string;
	scope: string;
};

export interface Repository {
	saveInstallation(installation: Installation): Promise<void>;
	hasInstallation(storeId: string): Promise<boolean>;
	getInstallments(storeId: string): Promise<InstallmentsSettings | null>;
	saveInstallments(
		storeId: string,
		settings: InstallmentsSettings,
	): Promise<void>;
	getQuantityPromo(storeId: string): Promise<QuantityPromoSettings | null>;
	saveQuantityPromo(
		storeId: string,
		settings: QuantityPromoSettings,
	): Promise<void>;
	getCountdownBanner(storeId: string): Promise<CountdownBannerSettings | null>;
	saveCountdownBanner(
		storeId: string,
		settings: CountdownBannerSettings,
	): Promise<void>;
	getFreeShipping(storeId: string): Promise<FreeShippingSettings | null>;
	saveFreeShipping(
		storeId: string,
		settings: FreeShippingSettings,
	): Promise<void>;
	getFaq(storeId: string): Promise<FaqSettings | null>;
	saveFaq(storeId: string, settings: FaqSettings): Promise<void>;
	getSizeGuide(storeId: string): Promise<SizeGuideSettings | null>;
	saveSizeGuide(storeId: string, settings: SizeGuideSettings): Promise<void>;
	getCouponPopup(storeId: string): Promise<CouponPopupSettings | null>;
	saveCouponPopup(
		storeId: string,
		settings: CouponPopupSettings,
	): Promise<void>;
	getVideoSlider(storeId: string): Promise<VideoSliderSettings | null>;
	saveVideoSlider(
		storeId: string,
		settings: VideoSliderSettings,
	): Promise<void>;
	getPrizeWheel(storeId: string): Promise<PrizeWheelSettings | null>;
	savePrizeWheel(storeId: string, settings: PrizeWheelSettings): Promise<void>;
	getReviewSettings(storeId: string): Promise<ReviewSettings | null>;
	saveReviewSettings(storeId: string, settings: ReviewSettings): Promise<void>;
	/**
	 * Leaves the review waiting for approval. A second one for the same product
	 * and email is ignored. `false` when too many are waiting.
	 */
	addReview(storeId: string, review: NewReview): Promise<boolean>;
	getProductReviews(
		storeId: string,
		productId: string,
	): Promise<ProductReviews>;
	/** Every review waiting for approval, oldest first. */
	getPendingReviews(storeId: string): Promise<StoredReview[]>;
	/** A page of the published reviews, newest first. Pages start at 1. */
	getPublishedReviews(
		storeId: string,
		page: number,
	): Promise<{ reviews: StoredReview[]; total: number }>;
	setReviewPublished(
		storeId: string,
		id: string,
		published: boolean,
	): Promise<void>;
	deleteReview(storeId: string, id: string): Promise<void>;
	/** For customers/redact. */
	deleteCustomerReviews(storeId: string, emailKey: string): Promise<void>;
	/** For customers/data_request: marks the reviews that the store must send. */
	requestCustomerReviews(
		storeId: string,
		emailKey: string,
		customer: string,
	): Promise<void>;
	getRequestedReviews(storeId: string): Promise<StoredReview[]>;
	closeDataRequest(storeId: string, customer: string): Promise<void>;
	/** Removes the installation, every setting and the reviews of the store. */
	deleteStore(storeId: string): Promise<void>;
}

// A dedicated schema, because hosts such as Supabase publish the tables in
// `public` through an HTTP API.
const SCHEMA = `
	create schema if not exists widgets;

	create table if not exists widgets.stores (
		id bigint primary key,
		access_token_encrypted text not null,
		scope text not null,
		installed_at timestamptz not null default now(),
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.installments (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		count integer not null check (count between 2 and 24),
		min_price numeric(12, 2) not null check (min_price >= 0),
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.quantity_promos (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		tiers jsonb not null,
		product_handles jsonb not null,
		include_on_sale boolean not null,
		updated_at timestamptz not null default now()
	);

	alter table widgets.quantity_promos
		add column if not exists categories jsonb not null default '[]';

	create table if not exists widgets.countdown_banners (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		message text not null,
		ends_at timestamptz,
		coupon text not null,
		placement text not null check (placement in ('bar', 'product', 'both')),
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.free_shipping (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		min_amount numeric(12, 2) check (min_amount > 0),
		scope text not null,
		placement text not null check (placement in ('bar', 'product', 'both')),
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.faqs (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		questions jsonb not null,
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.size_guides (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		tables jsonb not null,
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.coupon_popups (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		title text not null,
		message text not null,
		coupon text not null,
		ends_at timestamptz,
		delay_seconds integer not null check (delay_seconds between 0 and 60),
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.video_sliders (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		title text not null,
		format text not null check (format in ('horizontal', 'vertical')),
		videos jsonb not null,
		updated_at timestamptz not null default now()
	);

	alter table widgets.video_sliders drop column if exists position;

	create table if not exists widgets.prize_wheels (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		title text not null,
		message text not null,
		prizes jsonb not null,
		empty_slices integer not null check (empty_slices >= 0),
		ends_at timestamptz,
		delay_seconds integer not null check (delay_seconds between 0 and 60),
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.review_settings (
		store_id bigint primary key references widgets.stores (id) on delete cascade,
		enabled boolean not null,
		accept_new boolean not null,
		updated_at timestamptz not null default now()
	);

	create table if not exists widgets.reviews (
		id bigint generated always as identity primary key,
		store_id bigint not null references widgets.stores (id) on delete cascade,
		product_id bigint not null,
		product_name text not null,
		author text not null,
		email_key text not null,
		rating smallint not null check (rating between 1 and 5),
		comment text not null,
		published boolean not null default false,
		data_request_customer text,
		created_at timestamptz not null default now(),
		unique (store_id, product_id, email_key)
	);

	create index if not exists reviews_by_state
		on widgets.reviews (store_id, published, created_at);
`;

const storedReview = (row: postgres.Row): StoredReview => ({
	id: String(row.id),
	productName: row.product_name,
	author: row.author,
	rating: row.rating,
	comment: row.comment,
	published: row.published,
	createdAt: row.created_at.toISOString(),
	dataRequestCustomer: row.data_request_customer,
});

const isLocal = (databaseUrl: string) =>
	["localhost", "127.0.0.1"].includes(new URL(databaseUrl).hostname);

export async function createPostgresRepository(
	databaseUrl: string,
): Promise<Repository & { close(): Promise<void> }> {
	// `prepare: false` keeps it working behind transaction poolers.
	const sql = postgres(databaseUrl, {
		prepare: false,
		ssl: isLocal(databaseUrl) ? false : "require",
		onnotice: () => {},
	});
	await sql.unsafe(SCHEMA);

	return {
		async saveInstallation({ storeId, accessTokenEncrypted, scope }) {
			await sql`
				insert into widgets.stores (id, access_token_encrypted, scope)
				values (${storeId}, ${accessTokenEncrypted}, ${scope})
				on conflict (id) do update set
					access_token_encrypted = excluded.access_token_encrypted,
					scope = excluded.scope,
					updated_at = now()
			`;
		},

		async hasInstallation(storeId) {
			const rows =
				await sql`select 1 from widgets.stores where id = ${storeId}`;
			return rows.length > 0;
		},

		async getInstallments(storeId) {
			const [row] = await sql`
				select enabled, count, min_price
				from widgets.installments
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				count: row.count,
				minPrice: Number(row.min_price),
			};
		},

		async saveInstallments(storeId, { enabled, count, minPrice }) {
			await sql`
				insert into widgets.installments (store_id, enabled, count, min_price)
				values (${storeId}, ${enabled}, ${count}, ${minPrice})
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					count = excluded.count,
					min_price = excluded.min_price,
					updated_at = now()
			`;
		},

		async getQuantityPromo(storeId) {
			const [row] = await sql`
				select enabled, tiers, categories, product_handles, include_on_sale
				from widgets.quantity_promos
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				tiers: row.tiers,
				categories: row.categories,
				productHandles: row.product_handles,
				includeOnSale: row.include_on_sale,
			};
		},

		async saveQuantityPromo(
			storeId,
			{ enabled, tiers, categories, productHandles, includeOnSale },
		) {
			await sql`
				insert into widgets.quantity_promos
					(store_id, enabled, tiers, categories, product_handles, include_on_sale)
				values (
					${storeId}, ${enabled}, ${sql.json(tiers)},
					${sql.json(categories)}, ${sql.json(productHandles)}, ${includeOnSale}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					tiers = excluded.tiers,
					categories = excluded.categories,
					product_handles = excluded.product_handles,
					include_on_sale = excluded.include_on_sale,
					updated_at = now()
			`;
		},

		async getCountdownBanner(storeId) {
			const [row] = await sql`
				select enabled, message, ends_at, coupon, placement
				from widgets.countdown_banners
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				message: row.message,
				endsAt: row.ends_at?.toISOString() ?? null,
				coupon: row.coupon,
				placement: row.placement,
			};
		},

		async saveCountdownBanner(
			storeId,
			{ enabled, message, endsAt, coupon, placement },
		) {
			await sql`
				insert into widgets.countdown_banners
					(store_id, enabled, message, ends_at, coupon, placement)
				values (
					${storeId}, ${enabled}, ${message}, ${endsAt}, ${coupon}, ${placement}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					message = excluded.message,
					ends_at = excluded.ends_at,
					coupon = excluded.coupon,
					placement = excluded.placement,
					updated_at = now()
			`;
		},

		async getFreeShipping(storeId) {
			const [row] = await sql`
				select enabled, min_amount, scope, placement
				from widgets.free_shipping
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				minAmount: row.min_amount === null ? null : Number(row.min_amount),
				scope: row.scope,
				placement: row.placement,
			};
		},

		async saveFreeShipping(storeId, { enabled, minAmount, scope, placement }) {
			await sql`
				insert into widgets.free_shipping
					(store_id, enabled, min_amount, scope, placement)
				values (${storeId}, ${enabled}, ${minAmount}, ${scope}, ${placement})
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					min_amount = excluded.min_amount,
					scope = excluded.scope,
					placement = excluded.placement,
					updated_at = now()
			`;
		},

		async getFaq(storeId) {
			const [row] = await sql`
				select enabled, questions
				from widgets.faqs
				where store_id = ${storeId}
			`;
			return row ? { enabled: row.enabled, questions: row.questions } : null;
		},

		async saveFaq(storeId, { enabled, questions }) {
			await sql`
				insert into widgets.faqs (store_id, enabled, questions)
				values (${storeId}, ${enabled}, ${sql.json(questions)})
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					questions = excluded.questions,
					updated_at = now()
			`;
		},

		async getSizeGuide(storeId) {
			const [row] = await sql`
				select enabled, tables
				from widgets.size_guides
				where store_id = ${storeId}
			`;
			return row ? { enabled: row.enabled, tables: row.tables } : null;
		},

		async saveSizeGuide(storeId, { enabled, tables }) {
			await sql`
				insert into widgets.size_guides (store_id, enabled, tables)
				values (${storeId}, ${enabled}, ${sql.json(tables)})
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					tables = excluded.tables,
					updated_at = now()
			`;
		},

		async getCouponPopup(storeId) {
			const [row] = await sql`
				select enabled, title, message, coupon, ends_at, delay_seconds
				from widgets.coupon_popups
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				title: row.title,
				message: row.message,
				coupon: row.coupon,
				endsAt: row.ends_at?.toISOString() ?? null,
				delaySeconds: row.delay_seconds,
			};
		},

		async saveCouponPopup(
			storeId,
			{ enabled, title, message, coupon, endsAt, delaySeconds },
		) {
			await sql`
				insert into widgets.coupon_popups
					(store_id, enabled, title, message, coupon, ends_at, delay_seconds)
				values (
					${storeId}, ${enabled}, ${title}, ${message}, ${coupon}, ${endsAt},
					${delaySeconds}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					title = excluded.title,
					message = excluded.message,
					coupon = excluded.coupon,
					ends_at = excluded.ends_at,
					delay_seconds = excluded.delay_seconds,
					updated_at = now()
			`;
		},

		async getVideoSlider(storeId) {
			const [row] = await sql`
				select enabled, title, format, videos
				from widgets.video_sliders
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				title: row.title,
				format: row.format,
				// Videos saved when the slider was in the home page have no products.
				videos: row.videos.map((video: SliderVideo) => ({
					...video,
					categories: video.categories ?? [],
					productHandles: video.productHandles ?? [],
				})),
			};
		},

		async saveVideoSlider(storeId, { enabled, title, format, videos }) {
			await sql`
				insert into widgets.video_sliders
					(store_id, enabled, title, format, videos)
				values (
					${storeId}, ${enabled}, ${title}, ${format}, ${sql.json(videos)}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					title = excluded.title,
					format = excluded.format,
					videos = excluded.videos,
					updated_at = now()
			`;
		},

		async getPrizeWheel(storeId) {
			const [row] = await sql`
				select
					enabled, title, message, prizes, empty_slices, ends_at, delay_seconds
				from widgets.prize_wheels
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				title: row.title,
				message: row.message,
				prizes: row.prizes,
				emptySlices: row.empty_slices,
				endsAt: row.ends_at?.toISOString() ?? null,
				delaySeconds: row.delay_seconds,
			};
		},

		async savePrizeWheel(
			storeId,
			{ enabled, title, message, prizes, emptySlices, endsAt, delaySeconds },
		) {
			await sql`
				insert into widgets.prize_wheels (
					store_id, enabled, title, message, prizes, empty_slices, ends_at,
					delay_seconds
				)
				values (
					${storeId}, ${enabled}, ${title}, ${message}, ${sql.json(prizes)},
					${emptySlices}, ${endsAt}, ${delaySeconds}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					title = excluded.title,
					message = excluded.message,
					prizes = excluded.prizes,
					empty_slices = excluded.empty_slices,
					ends_at = excluded.ends_at,
					delay_seconds = excluded.delay_seconds,
					updated_at = now()
			`;
		},

		async getReviewSettings(storeId) {
			const [row] = await sql`
				select enabled, accept_new
				from widgets.review_settings
				where store_id = ${storeId}
			`;
			return row ? { enabled: row.enabled, acceptNew: row.accept_new } : null;
		},

		async saveReviewSettings(storeId, { enabled, acceptNew }) {
			await sql`
				insert into widgets.review_settings (store_id, enabled, accept_new)
				values (${storeId}, ${enabled}, ${acceptNew})
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					accept_new = excluded.accept_new,
					updated_at = now()
			`;
		},

		async addReview(
			storeId,
			{ productId, productName, author, emailKey, rating, comment },
		) {
			const [{ pending }] = await sql`
				select count(*)::int as pending
				from widgets.reviews
				where store_id = ${storeId} and not published
			`;
			if (pending >= MAX_PENDING) return false;
			await sql`
				insert into widgets.reviews
					(store_id, product_id, product_name, author, email_key, rating, comment)
				values (
					${storeId}, ${productId}, ${productName}, ${author}, ${emailKey},
					${rating}, ${comment}
				)
				on conflict (store_id, product_id, email_key) do nothing
			`;
			return true;
		},

		async getProductReviews(storeId, productId) {
			const [[totals], reviews] = await Promise.all([
				sql`
					select count(*)::int as count, coalesce(avg(rating), 0)::float as average
					from widgets.reviews
					where store_id = ${storeId} and product_id = ${productId} and published
				`,
				sql`
					select author, rating, comment, created_at
					from widgets.reviews
					where store_id = ${storeId} and product_id = ${productId} and published
					order by created_at desc, id desc
					limit ${PRODUCT_PAGE_REVIEWS}
				`,
			]);
			return {
				average: totals.average,
				count: totals.count,
				reviews: reviews.map((row) => ({
					author: row.author,
					rating: row.rating,
					comment: row.comment,
					createdAt: row.created_at.toISOString(),
				})),
			};
		},

		async getPendingReviews(storeId) {
			const rows = await sql`
				select * from widgets.reviews
				where store_id = ${storeId} and not published
				order by created_at, id
			`;
			return rows.map(storedReview);
		},

		async getPublishedReviews(storeId, page) {
			const [[{ total }], rows] = await Promise.all([
				sql`
					select count(*)::int as total from widgets.reviews
					where store_id = ${storeId} and published
				`,
				sql`
					select * from widgets.reviews
					where store_id = ${storeId} and published
					order by created_at desc, id desc
					limit ${ADMIN_PAGE_REVIEWS} offset ${(page - 1) * ADMIN_PAGE_REVIEWS}
				`,
			]);
			return { reviews: rows.map(storedReview), total };
		},

		async setReviewPublished(storeId, id, published) {
			await sql`
				update widgets.reviews set published = ${published}
				where store_id = ${storeId} and id = ${id}
			`;
		},

		async deleteReview(storeId, id) {
			await sql`
				delete from widgets.reviews where store_id = ${storeId} and id = ${id}
			`;
		},

		async deleteCustomerReviews(storeId, emailKey) {
			await sql`
				delete from widgets.reviews
				where store_id = ${storeId} and email_key = ${emailKey}
			`;
		},

		async requestCustomerReviews(storeId, emailKey, customer) {
			await sql`
				update widgets.reviews set data_request_customer = ${customer}
				where store_id = ${storeId} and email_key = ${emailKey}
			`;
		},

		async getRequestedReviews(storeId) {
			const rows = await sql`
				select * from widgets.reviews
				where store_id = ${storeId} and data_request_customer is not null
				order by data_request_customer, created_at
			`;
			return rows.map(storedReview);
		},

		async closeDataRequest(storeId, customer) {
			await sql`
				update widgets.reviews set data_request_customer = null
				where store_id = ${storeId} and data_request_customer = ${customer}
			`;
		},

		async deleteStore(storeId) {
			await sql`delete from widgets.stores where id = ${storeId}`;
		},

		close: () => sql.end(),
	};
}
