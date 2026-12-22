import postgres from "postgres";
import type { CountdownBannerSettings } from "./countdown.ts";
import type { FaqSettings } from "./faq.ts";
import type { InstallmentsSettings } from "./installments.ts";
import type { CouponPopupSettings } from "./popup.ts";
import type { QuantityPromoSettings } from "./quantity.ts";
import type { FreeShippingSettings } from "./shipping.ts";
import type { SizeGuideSettings } from "./sizes.ts";
import type { VideoSliderSettings } from "./videos.ts";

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
	/** Removes the installation and every setting of the store. */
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
		position text not null check (position in ('top', 'bottom')),
		videos jsonb not null,
		updated_at timestamptz not null default now()
	);
`;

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
				select enabled, tiers, product_handles, include_on_sale
				from widgets.quantity_promos
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				tiers: row.tiers,
				productHandles: row.product_handles,
				includeOnSale: row.include_on_sale,
			};
		},

		async saveQuantityPromo(
			storeId,
			{ enabled, tiers, productHandles, includeOnSale },
		) {
			await sql`
				insert into widgets.quantity_promos
					(store_id, enabled, tiers, product_handles, include_on_sale)
				values (
					${storeId}, ${enabled}, ${sql.json(tiers)},
					${sql.json(productHandles)}, ${includeOnSale}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					tiers = excluded.tiers,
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
				select enabled, title, format, position, videos
				from widgets.video_sliders
				where store_id = ${storeId}
			`;
			if (!row) return null;
			return {
				enabled: row.enabled,
				title: row.title,
				format: row.format,
				position: row.position,
				videos: row.videos,
			};
		},

		async saveVideoSlider(
			storeId,
			{ enabled, title, format, position, videos },
		) {
			await sql`
				insert into widgets.video_sliders
					(store_id, enabled, title, format, position, videos)
				values (
					${storeId}, ${enabled}, ${title}, ${format}, ${position},
					${sql.json(videos)}
				)
				on conflict (store_id) do update set
					enabled = excluded.enabled,
					title = excluded.title,
					format = excluded.format,
					position = excluded.position,
					videos = excluded.videos,
					updated_at = now()
			`;
		},

		async deleteStore(storeId) {
			await sql`delete from widgets.stores where id = ${storeId}`;
		},

		close: () => sql.end(),
	};
}
