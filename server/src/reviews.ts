import { createHmac } from "node:crypto";
import type { ReviewsConfig } from "../../shared/widget-config.ts";

export type ReviewSettings = ReviewsConfig & { enabled: boolean };

export const DEFAULT_REVIEWS: ReviewSettings = {
	enabled: false,
	acceptNew: true,
};

export const MAX_AUTHOR = 40;
export const MAX_COMMENT = 1000;
const MIN_COMMENT = 5;
const MAX_PRODUCT_NAME = 200;
const MAX_EMAIL = 254;

/** Published reviews that a product page gets, newest first. */
export const PRODUCT_PAGE_REVIEWS = 30;
/** Published reviews in each page of the settings. */
export const ADMIN_PAGE_REVIEWS = 20;
/** Over this, the form stops accepting, so a flood can't fill the database. */
export const MAX_PENDING = 200;

export type NewReview = {
	productId: string;
	productName: string;
	author: string;
	/** See `emailKey`. The email itself is never stored. */
	emailKey: string;
	rating: number;
	comment: string;
};

export type StoredReview = {
	id: string;
	productName: string;
	author: string;
	rating: number;
	comment: string;
	published: boolean;
	createdAt: string;
	/** Tiendanube's id of the customer who asked for their data, if any. */
	dataRequestCustomer: string | null;
};

const singleLine = (value: unknown) =>
	typeof value === "string"
		? value.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim()
		: "";

const multiLine = (value: unknown) =>
	typeof value === "string"
		? value
				.replaceAll("\r\n", "\n")
				.replace(/[^\P{Cc}\n]/gu, " ")
				.replace(/\n{3,}/g, "\n\n")
				.trim()
		: "";

const hasLink = (text: string) => /https?:|www\./i.test(text);

export const readReviewSettings = (
	body: Record<string, unknown>,
): ReviewSettings => ({
	enabled: body.enabled === "on",
	acceptNew: body.acceptNew === "on",
});

/**
 * Stands for an email without revealing it: enough to find a customer's reviews
 * when a privacy webhook brings the email, and to allow one per product.
 */
export const emailKey = (storeId: string, email: string, secret: Buffer) =>
	createHmac("sha256", secret)
		.update(`review-email:${storeId}:${email.trim().toLowerCase()}`)
		.digest("hex");

export function parseReview(
	body: Record<string, unknown>,
	keyOf: (email: string) => string,
): { review: NewReview } | { error: string } {
	const productId = singleLine(body.productId);
	const productName = singleLine(body.productName).slice(0, MAX_PRODUCT_NAME);
	if (!/^\d{1,18}$/.test(productId) || !productName) {
		return { error: "Falta el producto." };
	}
	const rating = Number(singleLine(body.rating));
	if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
		return { error: "Elegí de 1 a 5 estrellas." };
	}
	const author = singleLine(body.author);
	if (!author || author.length > MAX_AUTHOR) {
		return { error: `Escribí tu nombre, de hasta ${MAX_AUTHOR} caracteres.` };
	}
	const email = singleLine(body.email);
	if (email.length > MAX_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return { error: "Revisá el email." };
	}
	const comment = multiLine(body.comment);
	if (comment.length < MIN_COMMENT || comment.length > MAX_COMMENT) {
		return {
			error: `Escribí tu reseña, de ${MIN_COMMENT} a ${MAX_COMMENT} caracteres.`,
		};
	}
	if (hasLink(author) || hasLink(comment)) {
		return { error: "La reseña no puede tener links." };
	}
	return {
		review: {
			productId,
			productName,
			author,
			emailKey: keyOf(email),
			rating,
			comment,
		},
	};
}
