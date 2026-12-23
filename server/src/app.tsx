import { randomBytes } from "node:crypto";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { WidgetConfig } from "../../shared/widget-config.ts";
import {
	DEFAULT_COUNTDOWN_BANNER,
	countdownBannerForm,
	hasEnded,
	parseCountdownBannerForm,
	readCountdownBannerForm,
} from "./countdown.ts";
import { encrypt, isValidWebhookSignature } from "./crypto.ts";
import type { Env } from "./env.ts";
import { DEFAULT_FAQ, faqForm, parseFaqForm, readFaqForm } from "./faq.ts";
import { DEFAULT_INSTALLMENTS, parseInstallmentsForm } from "./installments.ts";
import {
	CountdownBannerPage,
	CouponPopupPage,
	FaqPage,
	FreeShippingPage,
	InstallmentsPage,
	MessagePage,
	PrizeWheelPage,
	QuantityPromoPage,
	ReviewsPage,
	SizeGuidePage,
	VideoSliderPage,
} from "./pages.tsx";
import {
	DEFAULT_COUPON_POPUP,
	couponPopupForm,
	parseCouponPopupForm,
	readCouponPopupForm,
} from "./popup.ts";
import {
	DEFAULT_QUANTITY_PROMO,
	parseQuantityPromoForm,
	quantityPromoForm,
	readQuantityPromoForm,
} from "./quantity.ts";
import { createRateLimit } from "./rate-limit.ts";
import type { Repository } from "./repository.ts";
import {
	ADMIN_PAGE_REVIEWS,
	DEFAULT_REVIEWS,
	emailKey,
	parseReview,
	readReviewSettings,
} from "./reviews.ts";
import {
	DEFAULT_FREE_SHIPPING,
	freeShippingForm,
	parseFreeShippingForm,
	readFreeShippingForm,
} from "./shipping.ts";
import {
	DEFAULT_SIZE_GUIDE,
	parseSizeGuideForm,
	readSizeGuideForm,
	sizeGuideForm,
} from "./sizes.ts";
import { authorizeUrl, exchangeCode } from "./tiendanube.ts";
import {
	DEFAULT_VIDEO_SLIDER,
	parseVideoSliderForm,
	readVideoSliderForm,
	videoSliderForm,
} from "./videos.ts";
import {
	DEFAULT_PRIZE_WHEEL,
	isWheelActive,
	parsePrizeWheelForm,
	prizeWheelForm,
	readPrizeWheelForm,
} from "./wheel.ts";

const STATE_COOKIE = "oauth_state";
const SESSION_COOKIE = "session";
const STATE_SECONDS = 10 * 60;
const SESSION_SECONDS = 8 * 60 * 60;
const HOUR_MS = 60 * 60 * 1000;
/** Reviews one address can send per hour. A shared network needs a few. */
const REVIEWS_PER_HOUR = 5;

export type AppOptions = {
	env: Omit<Env, "port" | "databaseUrl">;
	repository: Repository;
	fetchFn?: typeof fetch;
};

export function createApp({ env, repository, fetchFn }: AppOptions) {
	const app = new Hono();
	const cookieOptions = {
		httpOnly: true,
		sameSite: "Lax",
		secure: env.publicUrl.startsWith("https:"),
		path: "/",
	} as const;

	const withinReviewLimit = createRateLimit({
		max: REVIEWS_PER_HOUR,
		windowMs: HOUR_MS,
	});

	app.onError((error, c) => {
		if (error instanceof HTTPException) return error.getResponse();
		console.error(error);
		return c.text("Error interno", 500);
	});

	app.get("/health", (c) => c.text("ok"));

	// --- Storefront: read by the NubeSDK script from the shopper's browser ---

	app.get("/widget/config/:storeId{[0-9]{1,18}}", cors(), async (c) => {
		const storeId = c.req.param("storeId");
		const [
			installments,
			quantityPromo,
			countdownBanner,
			freeShipping,
			faq,
			sizeGuide,
			couponPopup,
			videoSlider,
			reviews,
			prizeWheel,
		] = await Promise.all([
			repository.getInstallments(storeId),
			repository.getQuantityPromo(storeId),
			repository.getCountdownBanner(storeId),
			repository.getFreeShipping(storeId),
			repository.getFaq(storeId),
			repository.getSizeGuide(storeId),
			repository.getCouponPopup(storeId),
			repository.getVideoSlider(storeId),
			repository.getReviewSettings(storeId),
			repository.getPrizeWheel(storeId),
		]);
		const config: WidgetConfig = {
			installments: installments?.enabled
				? { count: installments.count, minPrice: installments.minPrice }
				: null,
			quantityPromo: quantityPromo?.enabled
				? {
						tiers: quantityPromo.tiers,
						categories: quantityPromo.categories,
						productHandles: quantityPromo.productHandles,
						includeOnSale: quantityPromo.includeOnSale,
					}
				: null,
			countdownBanner:
				countdownBanner?.enabled && !hasEnded(countdownBanner)
					? {
							message: countdownBanner.message,
							endsAt: countdownBanner.endsAt,
							coupon: countdownBanner.coupon,
							placement: countdownBanner.placement,
						}
					: null,
			freeShipping:
				freeShipping?.enabled && freeShipping.minAmount !== null
					? {
							minAmount: freeShipping.minAmount,
							scope: freeShipping.scope,
							placement: freeShipping.placement,
						}
					: null,
			faq: faq?.enabled ? { questions: faq.questions } : null,
			sizeGuide: sizeGuide?.enabled ? { tables: sizeGuide.tables } : null,
			couponPopup:
				couponPopup?.enabled &&
				!hasEnded(couponPopup) &&
				!isWheelActive(prizeWheel)
					? {
							title: couponPopup.title,
							message: couponPopup.message,
							coupon: couponPopup.coupon,
							endsAt: couponPopup.endsAt,
							delaySeconds: couponPopup.delaySeconds,
						}
					: null,
			videoSlider: videoSlider?.enabled
				? {
						title: videoSlider.title,
						format: videoSlider.format,
						position: videoSlider.position,
						videos: videoSlider.videos,
					}
				: null,
			reviews: reviews?.enabled ? { acceptNew: reviews.acceptNew } : null,
			prizeWheel: isWheelActive(prizeWheel)
				? {
						title: prizeWheel.title,
						message: prizeWheel.message,
						prizes: prizeWheel.prizes,
						emptySlices: prizeWheel.emptySlices,
						endsAt: prizeWheel.endsAt,
						delaySeconds: prizeWheel.delaySeconds,
					}
				: null,
		};
		c.header("Cache-Control", "public, max-age=60");
		return c.json(config);
	});

	app.get(
		"/widget/reviews/:storeId{[0-9]{1,18}}/:productId{[0-9]{1,18}}",
		cors(),
		async (c) => {
			const { storeId, productId } = c.req.param();
			const settings = await repository.getReviewSettings(storeId);
			if (!settings?.enabled) return c.json({ error: "No disponible" }, 404);
			c.header("Cache-Control", "public, max-age=60");
			return c.json(await repository.getProductReviews(storeId, productId));
		},
	);

	// Open to anyone, so nothing sent here shows until the store approves it.
	app.post(
		"/widget/reviews/:storeId{[0-9]{1,18}}",
		cors(),
		bodyLimit({ maxSize: 16 * 1024 }),
		async (c) => {
			const storeId = c.req.param("storeId");
			const settings = await repository.getReviewSettings(storeId);
			if (!settings?.enabled || !settings.acceptNew) {
				return c.json({ error: "La tienda no recibe reseñas ahora." }, 404);
			}
			const result = parseReview(await c.req.parseBody(), (email) =>
				emailKey(storeId, email, env.tokenEncryptionKey),
			);
			if ("error" in result) return c.json(result, 400);
			if (!withinReviewLimit(clientAddress(c))) {
				return c.json(
					{ error: "Enviaste varias reseñas seguidas. Probá en una hora." },
					429,
				);
			}
			if (!(await repository.addReview(storeId, result.review))) {
				return c.json(
					{ error: "La tienda no recibe más reseñas por ahora." },
					429,
				);
			}
			return c.json({ ok: true }, 202);
		},
	);

	// --- Privacy webhooks required by Tiendanube ---

	const verifiedWebhook = async (c: Context) => {
		const rawBody = await c.req.text();
		const signature = c.req.header("x-linkedstore-hmac-sha256");
		if (!isValidWebhookSignature(rawBody, signature, env.clientSecret)) {
			return null;
		}
		return JSON.parse(rawBody) as {
			store_id?: unknown;
			customer?: { id?: unknown; email?: unknown } | null;
		};
	};

	app.post("/webhooks/store-redact", async (c) => {
		const payload = await verifiedWebhook(c);
		if (!payload) return c.text("Firma inválida", 401);
		const storeId = String(payload.store_id ?? "");
		if (!/^\d+$/.test(storeId)) return c.text("Falta store_id", 400);
		await repository.deleteStore(storeId);
		return c.body(null, 200);
	});

	/** Reviews are the only customer data, and the email is how to find them. */
	const reviewsOwner = (
		payload: NonNullable<Awaited<ReturnType<typeof verifiedWebhook>>>,
	) => {
		const storeId = String(payload.store_id ?? "");
		const email = payload.customer?.email;
		if (!/^\d+$/.test(storeId) || typeof email !== "string" || !email.trim()) {
			return null;
		}
		return { storeId, key: emailKey(storeId, email, env.tokenEncryptionKey) };
	};

	app.post("/webhooks/customers-redact", async (c) => {
		const payload = await verifiedWebhook(c);
		if (!payload) return c.text("Firma inválida", 401);
		const owner = reviewsOwner(payload);
		if (owner) await repository.deleteCustomerReviews(owner.storeId, owner.key);
		return c.body(null, 200);
	});

	// The store answers the customer: the reviews page shows what to send.
	app.post("/webhooks/customers-data-request", async (c) => {
		const payload = await verifiedWebhook(c);
		if (!payload) return c.text("Firma inválida", 401);
		const owner = reviewsOwner(payload);
		if (owner) {
			await repository.requestCustomerReviews(
				owner.storeId,
				owner.key,
				String(payload.customer?.id ?? "sin número"),
			);
		}
		return c.body(null, 200);
	});

	// --- Admin: login with Tiendanube and widget settings ---

	const admin = new Hono();
	admin.use(
		secureHeaders({
			contentSecurityPolicy: {
				defaultSrc: ["'none'"],
				styleSrc: ["'unsafe-inline'"],
				formAction: ["'self'"],
				frameAncestors: ["'none'"],
				baseUri: ["'none'"],
			},
		}),
	);
	admin.use(async (c, next) => {
		await next();
		c.header("Cache-Control", "no-store");
	});
	admin.use(csrf({ origin: env.publicUrl }));

	const sessionStoreId = async (c: Context) => {
		const value = await getSignedCookie(c, env.sessionSecret, SESSION_COOKIE);
		if (!value) return null;
		const [storeId, expiresAt] = value.split(".");
		if (Number(expiresAt) < Date.now()) return null;
		return (await repository.hasInstallation(storeId)) ? storeId : null;
	};

	// A page, not a redirect: `form-action` blocks a form from ending up in
	// Tiendanube.
	const sessionExpired = (c: Context) =>
		c.html(
			<MessagePage
				title="Tu sesión venció"
				message="Los cambios no se guardaron. Entrá de nuevo para hacerlos."
			/>,
			401,
		);

	admin.get("/", (c) => c.redirect("/config"));

	admin.get("/auth/start", async (c) => {
		const state = randomBytes(24).toString("hex");
		await setSignedCookie(c, STATE_COOKIE, state, env.sessionSecret, {
			...cookieOptions,
			maxAge: STATE_SECONDS,
		});
		return c.redirect(authorizeUrl(env.appId, state));
	});

	admin.get("/auth/callback", async (c) => {
		const { code, state } = c.req.query();
		const expected = await getSignedCookie(c, env.sessionSecret, STATE_COOKIE);

		// Installing or opening the app from the Tiendanube admin lands here
		// without a state. Start our own login, so that nobody can sign a
		// merchant into another store with a link that carries a foreign code.
		if (!state && !expected) return c.redirect("/auth/start");
		// Some browsers load this page twice. The first load already used the
		// state and signed the merchant in.
		if (!expected && (await sessionStoreId(c))) return c.redirect("/config");

		deleteCookie(c, STATE_COOKIE, cookieOptions);
		if (!code || !state || state !== expected) {
			return c.html(
				<MessagePage
					title="No pudimos iniciar sesión"
					message="El inicio de sesión venció o quedó incompleto."
				/>,
				400,
			);
		}

		let token: Awaited<ReturnType<typeof exchangeCode>>;
		try {
			token = await exchangeCode(env, code, fetchFn);
		} catch (error) {
			console.error(error);
			return c.html(
				<MessagePage
					title="No pudimos conectar con Tiendanube"
					message="Tiendanube no aceptó el inicio de sesión. El código dura 5 minutos y sirve una sola vez."
				/>,
				502,
			);
		}

		await repository.saveInstallation({
			storeId: token.storeId,
			accessTokenEncrypted: encrypt(token.accessToken, env.tokenEncryptionKey),
			scope: token.scope,
		});
		await setSignedCookie(
			c,
			SESSION_COOKIE,
			`${token.storeId}.${Date.now() + SESSION_SECONDS * 1000}`,
			env.sessionSecret,
			{ ...cookieOptions, maxAge: SESSION_SECONDS },
		);
		return c.redirect("/config");
	});

	admin.get("/config", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings = await repository.getInstallments(storeId);
		return c.html(
			<InstallmentsPage
				settings={settings ?? DEFAULT_INSTALLMENTS}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const result = parseInstallmentsForm(await c.req.parseBody());
		if ("error" in result) {
			const settings = await repository.getInstallments(storeId);
			return c.html(
				<InstallmentsPage
					settings={settings ?? DEFAULT_INSTALLMENTS}
					error={result.error}
				/>,
				400,
			);
		}
		await repository.saveInstallments(storeId, result.settings);
		return c.redirect("/config?saved=1", 303);
	});

	admin.get("/config/quantity", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings = await repository.getQuantityPromo(storeId);
		return c.html(
			<QuantityPromoPage
				form={quantityPromoForm(settings ?? DEFAULT_QUANTITY_PROMO)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/quantity", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readQuantityPromoForm(await c.req.parseBody());
		const result = parseQuantityPromoForm(form);
		if ("error" in result) {
			return c.html(
				<QuantityPromoPage form={form} error={result.error} />,
				400,
			);
		}
		await repository.saveQuantityPromo(storeId, result.settings);
		return c.redirect("/config/quantity?saved=1", 303);
	});

	admin.get("/config/banner", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings =
			(await repository.getCountdownBanner(storeId)) ??
			DEFAULT_COUNTDOWN_BANNER;
		return c.html(
			<CountdownBannerPage
				form={countdownBannerForm(settings)}
				ended={settings.enabled && hasEnded(settings)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/banner", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readCountdownBannerForm(await c.req.parseBody());
		const result = parseCountdownBannerForm(form);
		if ("error" in result) {
			return c.html(
				<CountdownBannerPage form={form} error={result.error} />,
				400,
			);
		}
		await repository.saveCountdownBanner(storeId, result.settings);
		return c.redirect("/config/banner?saved=1", 303);
	});

	admin.get("/config/shipping", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings = await repository.getFreeShipping(storeId);
		return c.html(
			<FreeShippingPage
				form={freeShippingForm(settings ?? DEFAULT_FREE_SHIPPING)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/shipping", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readFreeShippingForm(await c.req.parseBody());
		const result = parseFreeShippingForm(form);
		if ("error" in result) {
			return c.html(<FreeShippingPage form={form} error={result.error} />, 400);
		}
		await repository.saveFreeShipping(storeId, result.settings);
		return c.redirect("/config/shipping?saved=1", 303);
	});

	admin.get("/config/faq", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings = await repository.getFaq(storeId);
		return c.html(
			<FaqPage
				form={faqForm(settings ?? DEFAULT_FAQ)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/faq", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readFaqForm(await c.req.parseBody());
		const result = parseFaqForm(form);
		if ("error" in result) {
			return c.html(<FaqPage form={form} error={result.error} />, 400);
		}
		await repository.saveFaq(storeId, result.settings);
		return c.redirect("/config/faq?saved=1", 303);
	});

	admin.get("/config/sizes", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings = await repository.getSizeGuide(storeId);
		return c.html(
			<SizeGuidePage
				form={sizeGuideForm(settings ?? DEFAULT_SIZE_GUIDE)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/sizes", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readSizeGuideForm(await c.req.parseBody());
		const result = parseSizeGuideForm(form);
		if ("error" in result) {
			return c.html(<SizeGuidePage form={form} error={result.error} />, 400);
		}
		await repository.saveSizeGuide(storeId, result.settings);
		return c.redirect("/config/sizes?saved=1", 303);
	});

	admin.get("/config/popup", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const [saved, wheel] = await Promise.all([
			repository.getCouponPopup(storeId),
			repository.getPrizeWheel(storeId),
		]);
		const settings = saved ?? DEFAULT_COUPON_POPUP;
		return c.html(
			<CouponPopupPage
				form={couponPopupForm(settings)}
				ended={settings.enabled && hasEnded(settings)}
				replaced={settings.enabled && isWheelActive(wheel)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/popup", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readCouponPopupForm(await c.req.parseBody());
		const result = parseCouponPopupForm(form);
		if ("error" in result) {
			return c.html(<CouponPopupPage form={form} error={result.error} />, 400);
		}
		await repository.saveCouponPopup(storeId, result.settings);
		return c.redirect("/config/popup?saved=1", 303);
	});

	admin.get("/config/videos", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings = await repository.getVideoSlider(storeId);
		return c.html(
			<VideoSliderPage
				form={videoSliderForm(settings ?? DEFAULT_VIDEO_SLIDER)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/videos", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readVideoSliderForm(await c.req.parseBody());
		const result = parseVideoSliderForm(form);
		if ("error" in result) {
			return c.html(<VideoSliderPage form={form} error={result.error} />, 400);
		}
		await repository.saveVideoSlider(storeId, result.settings);
		return c.redirect("/config/videos?saved=1", 303);
	});

	admin.get("/config/reviews", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const page = Math.min(
			Math.max(Math.trunc(Number(c.req.query("page"))) || 1, 1),
			100_000,
		);
		const [settings, pending, published, requested] = await Promise.all([
			repository.getReviewSettings(storeId),
			repository.getPendingReviews(storeId),
			repository.getPublishedReviews(storeId, page),
			repository.getRequestedReviews(storeId),
		]);
		return c.html(
			<ReviewsPage
				settings={settings ?? DEFAULT_REVIEWS}
				pending={pending}
				published={published.reviews}
				total={published.total}
				page={page}
				pages={Math.ceil(published.total / ADMIN_PAGE_REVIEWS)}
				requested={requested}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/reviews", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		await repository.saveReviewSettings(
			storeId,
			readReviewSettings(await c.req.parseBody()),
		);
		return c.redirect("/config/reviews?saved=1", 303);
	});

	admin.post("/config/reviews/:id{[0-9]{1,18}}", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const id = c.req.param("id");
		const { action } = await c.req.parseBody();
		if (action === "publish" || action === "hide") {
			await repository.setReviewPublished(storeId, id, action === "publish");
		} else if (action === "delete") {
			await repository.deleteReview(storeId, id);
		} else {
			return c.text("Acción desconocida", 400);
		}
		return c.redirect("/config/reviews?saved=1", 303);
	});

	admin.post("/config/reviews/data-request", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const { customer } = await c.req.parseBody();
		await repository.closeDataRequest(storeId, String(customer ?? ""));
		return c.redirect("/config/reviews?saved=1", 303);
	});

	admin.get("/config/wheel", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return c.redirect("/auth/start");
		const settings =
			(await repository.getPrizeWheel(storeId)) ?? DEFAULT_PRIZE_WHEEL;
		return c.html(
			<PrizeWheelPage
				form={prizeWheelForm(settings)}
				odds={settings}
				ended={settings.enabled && hasEnded(settings)}
				saved={c.req.query("saved") === "1"}
			/>,
		);
	});

	admin.post("/config/wheel", async (c) => {
		const storeId = await sessionStoreId(c);
		if (!storeId) return sessionExpired(c);
		const form = readPrizeWheelForm(await c.req.parseBody());
		const result = parsePrizeWheelForm(form);
		if ("error" in result) {
			return c.html(<PrizeWheelPage form={form} error={result.error} />, 400);
		}
		await repository.savePrizeWheel(storeId, result.settings);
		return c.redirect("/config/wheel?saved=1", 303);
	});

	app.route("/", admin);
	return app;
}

/**
 * Render is behind Cloudflare, which sets the first header. A visitor may forge
 * the second one, so the limit of pending reviews does not depend on this.
 */
const clientAddress = (c: Context) =>
	c.req.header("cf-connecting-ip") ??
	c.req.header("x-forwarded-for")?.split(",")[0].trim() ??
	"unknown";
