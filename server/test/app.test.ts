import { createHmac } from "node:crypto";
import {
	afterAll,
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { createApp } from "../src/app.tsx";
import type { CountdownBannerSettings } from "../src/countdown.ts";
import { decrypt } from "../src/crypto.ts";
import type { FaqSettings } from "../src/faq.ts";
import type { InstallmentsSettings } from "../src/installments.ts";
import type { CouponPopupSettings } from "../src/popup.ts";
import type { QuantityPromoSettings } from "../src/quantity.ts";
import {
	type Installation,
	type Repository,
	createPostgresRepository,
} from "../src/repository.ts";
import {
	MAX_PENDING,
	type NewReview,
	type ReviewSettings,
	type StoredReview,
} from "../src/reviews.ts";
import type { FreeShippingSettings } from "../src/shipping.ts";
import type { SizeGuideSettings } from "../src/sizes.ts";
import type { VideoSliderSettings } from "../src/videos.ts";
import type { PrizeWheelSettings } from "../src/wheel.ts";

const env = {
	appId: "123",
	clientSecret: "test-client-secret",
	publicUrl: "https://widgets.example",
	sessionSecret: "s".repeat(32),
	tokenEncryptionKey: Buffer.alloc(32, 7),
};

type MemoryReview = NewReview & StoredReview & { storeId: string };

function createMemoryRepository() {
	const stores = new Map<string, Installation>();
	const installments = new Map<string, InstallmentsSettings>();
	const quantityPromos = new Map<string, QuantityPromoSettings>();
	const countdownBanners = new Map<string, CountdownBannerSettings>();
	const freeShipping = new Map<string, FreeShippingSettings>();
	const faqs = new Map<string, FaqSettings>();
	const sizeGuides = new Map<string, SizeGuideSettings>();
	const couponPopups = new Map<string, CouponPopupSettings>();
	const videoSliders = new Map<string, VideoSliderSettings>();
	const prizeWheels = new Map<string, PrizeWheelSettings>();
	const reviewSettings = new Map<string, ReviewSettings>();
	const reviews = new Map<string, MemoryReview>();
	const reviewsOf = (storeId: string) =>
		[...reviews.values()].filter((review) => review.storeId === storeId);
	const repository: Repository = {
		saveInstallation: async (i) => void stores.set(i.storeId, i),
		hasInstallation: async (id) => stores.has(id),
		getInstallments: async (id) => installments.get(id) ?? null,
		saveInstallments: async (id, s) => void installments.set(id, s),
		getQuantityPromo: async (id) => quantityPromos.get(id) ?? null,
		saveQuantityPromo: async (id, s) => void quantityPromos.set(id, s),
		getCountdownBanner: async (id) => countdownBanners.get(id) ?? null,
		saveCountdownBanner: async (id, s) => void countdownBanners.set(id, s),
		getFreeShipping: async (id) => freeShipping.get(id) ?? null,
		saveFreeShipping: async (id, s) => void freeShipping.set(id, s),
		getFaq: async (id) => faqs.get(id) ?? null,
		saveFaq: async (id, s) => void faqs.set(id, s),
		getSizeGuide: async (id) => sizeGuides.get(id) ?? null,
		saveSizeGuide: async (id, s) => void sizeGuides.set(id, s),
		getCouponPopup: async (id) => couponPopups.get(id) ?? null,
		saveCouponPopup: async (id, s) => void couponPopups.set(id, s),
		getVideoSlider: async (id) => videoSliders.get(id) ?? null,
		saveVideoSlider: async (id, s) => void videoSliders.set(id, s),
		getPrizeWheel: async (id) => prizeWheels.get(id) ?? null,
		savePrizeWheel: async (id, s) => void prizeWheels.set(id, s),
		getReviewSettings: async (id) => reviewSettings.get(id) ?? null,
		saveReviewSettings: async (id, s) => void reviewSettings.set(id, s),
		addReview: async (storeId, review) => {
			const pending = reviewsOf(storeId).filter((r) => !r.published);
			if (pending.length >= MAX_PENDING) return false;
			const same = reviewsOf(storeId).some(
				(r) =>
					r.productId === review.productId && r.emailKey === review.emailKey,
			);
			const id = String(reviews.size + 1);
			if (!same) {
				reviews.set(id, {
					...review,
					id,
					storeId,
					published: false,
					createdAt: "2026-12-22T15:00:00.000Z",
					dataRequestCustomer: null,
				});
			}
			return true;
		},
		getProductReviews: async (storeId, productId) => {
			const found = reviewsOf(storeId).filter(
				(r) => r.published && r.productId === productId,
			);
			return {
				average:
					found.reduce((sum, r) => sum + r.rating, 0) / (found.length || 1),
				count: found.length,
				reviews: found.map(({ author, rating, comment, createdAt }) => ({
					author,
					rating,
					comment,
					createdAt,
				})),
			};
		},
		getPendingReviews: async (storeId) =>
			reviewsOf(storeId).filter((r) => !r.published),
		getPublishedReviews: async (storeId) => {
			const found = reviewsOf(storeId).filter((r) => r.published);
			return { reviews: found, total: found.length };
		},
		setReviewPublished: async (storeId, id, published) => {
			const review = reviews.get(id);
			if (review?.storeId === storeId) review.published = published;
		},
		deleteReview: async (storeId, id) => {
			if (reviews.get(id)?.storeId === storeId) reviews.delete(id);
		},
		deleteCustomerReviews: async (storeId, key) => {
			for (const r of reviewsOf(storeId)) {
				if (r.emailKey === key) reviews.delete(r.id);
			}
		},
		requestCustomerReviews: async (storeId, key, customer) => {
			for (const r of reviewsOf(storeId)) {
				if (r.emailKey === key) r.dataRequestCustomer = customer;
			}
		},
		getRequestedReviews: async (storeId) =>
			reviewsOf(storeId).filter((r) => r.dataRequestCustomer !== null),
		closeDataRequest: async (storeId, customer) => {
			for (const r of reviewsOf(storeId)) {
				if (r.dataRequestCustomer === customer) r.dataRequestCustomer = null;
			}
		},
		deleteStore: async (id) => {
			prizeWheels.delete(id);
			reviewSettings.delete(id);
			for (const r of reviewsOf(id)) reviews.delete(r.id);
			videoSliders.delete(id);
			couponPopups.delete(id);
			faqs.delete(id);
			sizeGuides.delete(id);
			freeShipping.delete(id);
			countdownBanners.delete(id);
			quantityPromos.delete(id);
			stores.delete(id);
			installments.delete(id);
		},
	};
	return { repository, stores, reviews };
}

const cookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";")[0])
		.join("; ");

const tokenResponse = (body: unknown, status = 200) =>
	vi.fn(async () => Response.json(body, { status }));

function setup(
	fetchFn = tokenResponse({
		access_token: "secret-token",
		scope: "read_products,write_scripts",
		user_id: "789",
	}),
) {
	const { repository, stores, reviews } = createMemoryRepository();
	const app = createApp({
		env,
		repository,
		fetchFn: fetchFn as unknown as typeof fetch,
	});

	const login = async () => {
		const start = await app.request("/auth/start");
		const location = new URL(start.headers.get("location") ?? "");
		const callback = await app.request(
			`/auth/callback?code=abc&state=${location.searchParams.get("state")}`,
			{ headers: { cookie: cookieOf(start) } },
		);
		return { location, callback, cookie: cookieOf(callback) };
	};

	const save = (
		cookie: string,
		form: Record<string, string>,
		origin?: string,
		path = "/config",
	) =>
		app.request(path, {
			method: "POST",
			headers: {
				cookie,
				origin: origin ?? env.publicUrl,
				"content-type": "application/x-www-form-urlencoded",
			},
			body: new URLSearchParams(form).toString(),
		});

	const publicConfig = async (storeId = "789") =>
		(await app.request(`/widget/config/${storeId}`)).json();

	return { app, stores, reviews, fetchFn, login, save, publicConfig };
}

beforeEach(() => {
	vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("login con Tiendanube", () => {
	it("completa el flujo y guarda el token cifrado", async () => {
		const { login, stores, fetchFn } = setup();
		const { location, callback } = await login();

		expect(location.origin + location.pathname).toBe(
			"https://www.tiendanube.com/apps/123/authorize",
		);
		expect(callback.headers.get("location")).toBe("/config");
		const [, request] = fetchFn.mock.calls[0] as unknown as [
			string,
			RequestInit,
		];
		expect(JSON.parse(String(request.body))).toEqual({
			client_id: "123",
			client_secret: "test-client-secret",
			grant_type: "authorization_code",
			code: "abc",
		});

		const stored = stores.get("789")?.accessTokenEncrypted ?? "";
		expect(stored).not.toContain("secret-token");
		expect(decrypt(stored, env.tokenEncryptionKey)).toBe("secret-token");
	});

	it("arranca un login propio cuando se instala desde Tiendanube", async () => {
		const { app, fetchFn } = setup();
		const response = await app.request("/auth/callback?code=abc");
		expect(response.headers.get("location")).toBe("/auth/start");
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it("rechaza un state que no coincide", async () => {
		const { app, fetchFn } = setup();
		const start = await app.request("/auth/start");
		const response = await app.request("/auth/callback?code=abc&state=otro", {
			headers: { cookie: cookieOf(start) },
		});
		expect(response.status).toBe(400);
		expect(fetchFn).not.toHaveBeenCalled();
	});

	it("sigue a la configuración si el navegador carga dos veces el regreso", async () => {
		const { app, fetchFn, login } = setup();
		const { location, cookie } = await login();
		const response = await app.request(
			`/auth/callback?code=abc&state=${location.searchParams.get("state")}`,
			{ headers: { cookie } },
		);
		expect(response.headers.get("location")).toBe("/config");
		expect(fetchFn).toHaveBeenCalledTimes(1);
	});

	it("avisa cuando Tiendanube rechaza el código, aun con HTTP 200", async () => {
		const { login, stores } = setup(tokenResponse({ error: "invalid_grant" }));
		const { callback } = await login();
		expect(callback.status).toBe(502);
		expect(stores.size).toBe(0);
	});
});

describe("configuración", () => {
	it("pide login sin sesión o con una cookie alterada", async () => {
		const { app, login } = setup();
		const { cookie } = await login();
		const forged = cookie.replace("session=789", "session=790");
		expect(forged).not.toBe(cookie);
		for (const headers of [{}, { cookie: forged }] as HeadersInit[]) {
			const response = await app.request("/config", { headers });
			expect(response.headers.get("location")).toBe("/auth/start");
		}
	});

	it("avisa que no guardó si la sesión venció", async () => {
		const { save, publicConfig } = setup();
		const response = await save("", { enabled: "on", count: "3" });
		expect(response.status).toBe(401);
		expect(await publicConfig()).toMatchObject({ installments: null });
	});

	it("no muestra nada en la tienda hasta que se activa", async () => {
		const { login, save, publicConfig } = setup();
		const { cookie } = await login();
		expect(await publicConfig()).toMatchObject({ installments: null });

		await save(cookie, { count: "3", minPrice: "0" });
		expect(await publicConfig()).toMatchObject({ installments: null });

		const saved = await save(cookie, {
			enabled: "on",
			count: "3",
			minPrice: "15000.50",
		});
		expect(saved.status).toBe(303);
		expect(await publicConfig()).toMatchObject({
			installments: { count: 3, minPrice: 15000.5 },
		});
		expect(await publicConfig("790")).toMatchObject({ installments: null });
	});

	it.each<Record<string, string>>([
		{ count: "1" },
		{ count: "25" },
		{ count: "2.5" },
		{ count: "" },
		{ count: "3", minPrice: "-1" },
		{ count: "3", minPrice: "abc" },
	])("rechaza valores inválidos: %o", async (form) => {
		const { login, save, publicConfig } = setup();
		const { cookie } = await login();
		const response = await save(cookie, { enabled: "on", ...form });
		expect(response.status).toBe(400);
		expect(await publicConfig()).toMatchObject({ installments: null });
	});

	it("rechaza formularios enviados desde otro sitio", async () => {
		const { login, save } = setup();
		const { cookie } = await login();
		const response = await save(
			cookie,
			{ enabled: "on", count: "3" },
			"https://malicioso.example",
		);
		expect(response.status).toBe(403);
	});

	it("deja leer la configuración pública desde cualquier tienda", async () => {
		const { app } = setup();
		const response = await app.request("/widget/config/789", {
			headers: { origin: "https://tienda.example" },
		});
		expect(response.headers.get("access-control-allow-origin")).toBe("*");
	});
});

describe("configuración de promos por cantidad", () => {
	const saveQuantity = async (form: Record<string, string>) => {
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const response = await save(cookie, form, undefined, "/config/quantity");
		const { quantityPromo } = await publicConfig();
		return { app, cookie, response, quantityPromo };
	};
	const valid = {
		quantity0: "2",
		percent0: "10",
		label0: "Más elegido",
		quantity1: "3",
		percent1: "15",
		label1: "Más conveniente",
	};

	it("publica las opciones ordenadas y los productos", async () => {
		const { response, quantityPromo } = await saveQuantity({
			enabled: "on",
			quantity0: "3",
			percent0: "15",
			label0: "Más conveniente",
			quantity2: "2",
			percent2: "10",
			appliesTo: "products",
			categories: "Vinos",
			products:
				"https://tienda.example/productos/malbec-x6/?variant=1\n/productos/aceite-2-l",
		});
		expect(response.headers.get("location")).toBe("/config/quantity?saved=1");
		expect(quantityPromo).toEqual({
			tiers: [
				{ quantity: 2, percent: 10, label: "" },
				{ quantity: 3, percent: 15, label: "Más conveniente" },
			],
			categories: [],
			productHandles: ["malbec-x6", "aceite-2-l"],
			includeOnSale: false,
		});
	});

	it("la limita a las categorías elegidas", async () => {
		const { quantityPromo } = await saveQuantity({
			enabled: "on",
			...valid,
			appliesTo: "categories",
			categories: "Vinos\n Tops / Remeras \n",
			products: "/productos/malbec-x6/",
		});
		expect(quantityPromo).toMatchObject({
			categories: ["Vinos", "Tops / Remeras"],
			productHandles: [],
		});
	});

	it("la aplica a toda la tienda si se elige esa opción", async () => {
		const { quantityPromo } = await saveQuantity({
			enabled: "on",
			...valid,
			appliesTo: "all",
			categories: "Vinos",
		});
		expect(quantityPromo).toMatchObject({ categories: [], productHandles: [] });
	});

	it("no la publica hasta que se activa", async () => {
		const { response, quantityPromo } = await saveQuantity(valid);
		expect(response.status).toBe(303);
		expect(quantityPromo).toBeNull();
	});

	it.each<[string, Record<string, string>]>([
		[
			"sin opciones",
			{ quantity0: "", percent0: "", quantity1: "", percent1: "" },
		],
		["una sola unidad", { quantity0: "1" }],
		["sin descuento", { percent0: "" }],
		["descuento excesivo", { percent1: "91" }],
		["cantidades repetidas", { quantity1: "2" }],
		["más unidades sin más descuento", { percent1: "10" }],
		[
			"un link que no es de producto",
			{ appliesTo: "products", products: "https://tienda.example/vinos" },
		],
		["categorías sin nombre", { appliesTo: "categories" }],
		["productos sin link", { appliesTo: "products" }],
		[
			"un link como categoría",
			{ appliesTo: "categories", categories: "https://tienda.example/vinos" },
		],
	])("rechaza %s y conserva lo escrito", async (_, changes) => {
		const { response, quantityPromo } = await saveQuantity({
			enabled: "on",
			...valid,
			label0: "Mi etiqueta",
			...changes,
		});
		expect(response.status).toBe(400);
		expect(await response.text()).toContain("Mi etiqueta");
		expect(quantityPromo).toBeNull();
	});
});

describe("configuración del banner", () => {
	afterEach(() => vi.useRealTimers());

	const valid = {
		enabled: "on",
		message: "Semana del Malbec",
		endsAt: "2027-01-10T23:59",
		coupon: "MALBEC15",
		placement: "both",
	};
	const saveBanner = async (changes: Record<string, string> = {}) => {
		vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z") });
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const response = await save(
			cookie,
			{ ...valid, ...changes },
			undefined,
			"/config/banner",
		);
		const published = async () => (await publicConfig()).countdownBanner;
		// Logs in again, because the session may expire as the clock moves.
		const page = async () => {
			const { cookie } = await login();
			const headers = { cookie };
			return (await app.request("/config/banner", { headers })).text();
		};
		return { response, published, page };
	};

	it("publica la fecha en hora de Argentina y la muestra igual al volver", async () => {
		const { response, published, page } = await saveBanner();
		expect(response.headers.get("location")).toBe("/config/banner?saved=1");
		expect(await published()).toEqual({
			message: "Semana del Malbec",
			endsAt: "2027-01-11T02:59:00.000Z",
			coupon: "MALBEC15",
			placement: "both",
		});
		expect(await page()).toContain('value="2027-01-10T23:59"');
	});

	it("deja de publicarlo al llegar la fecha y lo avisa", async () => {
		const { published, page } = await saveBanner();
		vi.setSystemTime(new Date("2027-01-11T02:58:59Z"));
		expect(await published()).not.toBeNull();
		expect(await page()).not.toContain("ya pasó");
		vi.setSystemTime(new Date("2027-01-11T02:59:00Z"));
		expect(await published()).toBeNull();
		expect(await page()).toContain("ya pasó");
	});

	it("sirve como aviso, sin fecha ni cupón", async () => {
		const { published } = await saveBanner({ endsAt: "", coupon: "" });
		expect(await published()).toMatchObject({ endsAt: null, coupon: "" });
	});

	it("no lo publica si está apagado, aunque la fecha haya pasado", async () => {
		const { response, published } = await saveBanner({
			enabled: "",
			endsAt: "2026-01-01T00:00",
		});
		expect(response.status).toBe(303);
		expect(await published()).toBeNull();
	});

	it.each<[string, Record<string, string>]>([
		["un texto vacío", { message: " " }],
		["un texto largo", { message: "a".repeat(61) }],
		["una fecha que ya pasó", { endsAt: "2027-01-01T09:00" }],
		["una fecha inexistente", { endsAt: "2027-02-31T10:00" }],
		["una fecha mal escrita", { endsAt: "mañana" }],
		["un cupón con espacios", { coupon: "MALBEC 15" }],
		["un cupón largo", { coupon: "SEMANADELMALBEC1" }],
		["un lugar desconocido", { placement: "popup" }],
	])("rechaza %s y conserva lo escrito", async (_, changes) => {
		const { response, published } = await saveBanner({
			message: "Mi oferta",
			coupon: "MICUPON",
			...changes,
		});
		expect(response.status).toBe(400);
		expect(await response.text()).toMatch(/Mi oferta|MICUPON/);
		expect(await published()).toBeNull();
	});
});

describe("configuración del popup", () => {
	afterEach(() => vi.useRealTimers());

	const valid = {
		enabled: "on",
		title: "10% en tu primera compra",
		message: "",
		coupon: "HOLA10",
		endsAt: "2027-01-10T23:59",
		delaySeconds: "0",
	};
	const savePopup = async (changes: Record<string, string> = {}) => {
		vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z") });
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const path = "/config/popup";
		const response = await save(
			cookie,
			{ ...valid, ...changes },
			undefined,
			path,
		);
		return {
			response,
			published: async () => (await publicConfig()).couponPopup,
			page: await (await app.request(path, { headers: { cookie } })).text(),
		};
	};

	it("publica el cupón hasta la fecha de fin", async () => {
		const { response, published, page } = await savePopup();
		expect(response.headers.get("location")).toBe("/config/popup?saved=1");
		expect(await published()).toEqual({
			title: "10% en tu primera compra",
			message: "",
			coupon: "HOLA10",
			endsAt: "2027-01-11T02:59:00.000Z",
			delaySeconds: 0,
		});
		expect(page).toContain('value="2027-01-10T23:59"');
		vi.setSystemTime(new Date("2027-01-11T02:59:00Z"));
		expect(await published()).toBeNull();
	});

	it("se puede guardar apagado y sin cupón, pero no se publica", async () => {
		const { response, published } = await savePopup({
			enabled: "",
			coupon: "",
		});
		expect(response.status).toBe(303);
		expect(await published()).toBeNull();
	});

	it.each<[string, Record<string, string>]>([
		["un título vacío", { title: " " }],
		["un título largo", { title: "a".repeat(51) }],
		["un texto largo", { message: "a".repeat(141) }],
		["activarlo sin cupón", { coupon: "" }],
		["un cupón con espacios", { coupon: "HOLA 10" }],
		["una fecha que ya pasó", { endsAt: "2027-01-01T09:00" }],
		["una fecha inexistente", { endsAt: "2027-02-31T10:00" }],
		["una espera vacía", { delaySeconds: "" }],
		["una espera larga", { delaySeconds: "61" }],
		["una espera con decimales", { delaySeconds: "1.5" }],
	])("rechaza %s", async (_, changes) => {
		const { response, published } = await savePopup(changes);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('role="alert"');
		expect(await published()).toBeNull();
	});
});

describe("configuración de la ruleta", () => {
	afterEach(() => vi.useRealTimers());

	const valid = {
		enabled: "on",
		title: "Girá y ganá",
		message: "",
		label0: "10% OFF",
		coupon0: "RULETA10",
		condition0: "Solo en vinos tintos",
		slices0: "3",
		label2: "Envío gratis",
		coupon2: "RULETAENVIO",
		slices2: "1",
		emptySlices: "2",
		endsAt: "2027-01-10T23:59",
		delaySeconds: "0",
	};
	const saveWheel = async (changes: Record<string, string> = {}) => {
		vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z") });
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const page = async (path: string) =>
			(await app.request(path, { headers: { cookie } })).text();
		const response = await save(
			cookie,
			{ ...valid, ...changes },
			undefined,
			"/config/wheel",
		);
		return {
			response,
			page,
			publicConfig,
			savePopup: () =>
				save(
					cookie,
					{
						enabled: "on",
						title: "Un cupón",
						coupon: "HOLA10",
						delaySeconds: "5",
					},
					undefined,
					"/config/popup",
				),
		};
	};

	it("publica los premios cargados hasta la fecha de fin", async () => {
		const { response, publicConfig, page } = await saveWheel();
		expect(response.headers.get("location")).toBe("/config/wheel?saved=1");
		expect((await publicConfig()).prizeWheel).toEqual({
			title: "Girá y ganá",
			message: "",
			prizes: [
				{
					label: "10% OFF",
					coupon: "RULETA10",
					condition: "Solo en vinos tintos",
					slices: 3,
				},
				{
					label: "Envío gratis",
					coupon: "RULETAENVIO",
					condition: "",
					slices: 1,
				},
			],
			emptySlices: 2,
			endsAt: "2027-01-11T02:59:00.000Z",
			delaySeconds: 0,
		});
		const html = await page("/config/wheel");
		expect(html).toContain("10% OFF: 3 de cada 6 giros");
		expect(html).toContain("Sin premio: 2 de cada 6 giros");
		vi.setSystemTime(new Date("2027-01-11T02:59:00Z"));
		expect((await publicConfig()).prizeWheel).toBeNull();
	});

	it("reemplaza al popup mientras está encendida", async () => {
		const { savePopup, publicConfig, page } = await saveWheel();
		await savePopup();
		expect((await publicConfig()).couponPopup).toBeNull();
		expect(await page("/config/popup")).toContain("está encendida");
		vi.setSystemTime(new Date("2027-01-11T02:59:00Z"));
		expect((await publicConfig()).couponPopup).not.toBeNull();
		expect(await page("/config/popup")).not.toContain("está encendida");
	});

	it("se puede guardar apagada y sin cupones, pero no se publica", async () => {
		const { response, publicConfig } = await saveWheel({
			enabled: "",
			coupon0: "",
			coupon2: "",
		});
		expect(response.status).toBe(303);
		expect((await publicConfig()).prizeWheel).toBeNull();
	});

	it.each<[string, Record<string, string>]>([
		["un título vacío", { title: "" }],
		["un premio sin nombre", { label0: "" }],
		["un nombre que no entra en la porción", { label0: "a".repeat(15) }],
		["activarla con un premio sin cupón", { coupon0: "" }],
		["un cupón con espacios", { coupon0: "RULETA 10" }],
		["el mismo cupón en dos premios", { coupon2: "ruleta10" }],
		["un premio sin porciones", { slices0: "0" }],
		["porciones con decimales", { slices0: "1.5" }],
		["menos de 4 porciones", { slices0: "1", emptySlices: "0" }],
		["más de 12 porciones", { emptySlices: "9" }],
		["porciones sin premio vacías", { emptySlices: "" }],
		["condiciones largas", { condition0: "a".repeat(91) }],
		["una fecha que ya pasó", { endsAt: "2027-01-01T09:00" }],
		["una espera larga", { delaySeconds: "61" }],
	])("rechaza %s", async (_, changes) => {
		const { response, publicConfig } = await saveWheel(changes);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('role="alert"');
		expect((await publicConfig()).prizeWheel).toBeNull();
	});
});

describe("configuración del slider de videos", () => {
	const valid = {
		enabled: "on",
		title: "Conocé la bodega",
		format: "horizontal",
		link0: "https://www.youtube.com/watch?v=YE7VzlLtp-4&t=10s",
		title0: "La cosecha",
		link2: "https://cdn.x.com/videos/bodega.mp4?v=2",
		poster2: "https://cdn.x.com/bodega.jpg",
		scope2: "Tintos\r\nhttps://x.com/productos/Malbec-X6/",
	};
	const saveVideos = async (changes: Record<string, string> = {}) => {
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const path = "/config/videos";
		const response = await save(
			cookie,
			{ ...valid, ...changes },
			undefined,
			path,
		);
		return {
			response,
			published: (await publicConfig()).videoSlider,
			page: await (await app.request(path, { headers: { cookie } })).text(),
		};
	};

	it("publica los videos en orden y los muestra al volver", async () => {
		const { response, published, page } = await saveVideos();
		expect(response.headers.get("location")).toBe("/config/videos?saved=1");
		expect(published).toEqual({
			title: "Conocé la bodega",
			format: "horizontal",
			videos: [
				{
					type: "youtube",
					id: "YE7VzlLtp-4",
					title: "La cosecha",
					categories: [],
					productHandles: [],
				},
				{
					type: "file",
					src: "https://cdn.x.com/videos/bodega.mp4?v=2",
					poster: "https://cdn.x.com/bodega.jpg",
					title: "",
					categories: ["Tintos"],
					productHandles: ["malbec-x6"],
				},
			],
		});
		expect(page).toContain(
			'value="https://www.youtube.com/watch?v=YE7VzlLtp-4"',
		);
		expect(page).toContain('value="https://cdn.x.com/videos/bodega.mp4?v=2"');
		expect(page).toContain("Tintos\n/productos/malbec-x6/");
		// Two videos and three places for more.
		expect(page).toContain('name="link4"');
		expect(page).not.toContain('name="link5"');
	});

	it.each([
		"https://youtu.be/YE7VzlLtp-4?si=abc",
		"youtube.com/shorts/YE7VzlLtp-4",
		"https://m.youtube.com/watch?app=desktop&v=YE7VzlLtp-4",
		"https://www.youtube.com/embed/YE7VzlLtp-4",
		"https://www.youtube.com/live/YE7VzlLtp-4",
	])("entiende el link %s", async (link0) => {
		const { published } = await saveVideos({ link0 });
		expect(published.videos[0].id).toBe("YE7VzlLtp-4");
	});

	it.each([
		"https://www.instagram.com/reel/DhUFHRIBttP/?igsh=abc==",
		"instagram.com/reels/DhUFHRIBttP",
		"https://www.instagram.com/p/DhUFHRIBttP/",
		"https://www.instagram.com/una.bodega/reel/DhUFHRIBttP/",
	])("entiende el link de Instagram %s", async (link0) => {
		const { published, page } = await saveVideos({ link0 });
		expect(published.videos[0]).toMatchObject({
			type: "instagram",
			id: "DhUFHRIBttP",
		});
		expect(page).toContain(
			'value="https://www.instagram.com/reel/DhUFHRIBttP/"',
		);
	});

	it("no lo publica apagado", async () => {
		const { response, published } = await saveVideos({ enabled: "" });
		expect(response.status).toBe(303);
		expect(published).toBeNull();
	});

	it.each<[string, Record<string, string>]>([
		["un canal de YouTube", { link0: "https://www.youtube.com/@bodega" }],
		[
			"un sitio parecido a YouTube",
			{ link0: "https://noyoutube.com/watch?v=YE7VzlLtp-4" },
		],
		["una cuenta de Instagram", { link0: "https://www.instagram.com/bodega/" }],
		[
			"un link corto de Instagram",
			{ link0: "https://www.instagram.com/share/reel/BAbcdEfGh1" },
		],
		["un link de TikTok", { link0: "https://www.tiktok.com/@bodega/video/1" }],
		["un texto que no es un link", { link0: "mi video" }],
		["un archivo sin https", { link2: "http://cdn.x.com/bodega.mp4" }],
		["una portada sin https", { poster2: "http://cdn.x.com/bodega.jpg" }],
		["un título sin video", { title1: "Falta el link" }],
		["un video repetido", { link1: "https://youtu.be/YE7VzlLtp-4" }],
		["un título largo", { title: "a".repeat(61) }],
		["un formato desconocido", { format: "cuadrado" }],
		["un link que no es de producto", { scope0: "https://x.com/tintos/" }],
		["productos sin video", { scope1: "Tintos" }],
		[
			"activarlo sin videos",
			{ link0: "", title0: "", link2: "", poster2: "", scope2: "" },
		],
	])("rechaza %s", async (_, changes) => {
		const { response, published } = await saveVideos(changes);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('role="alert"');
		expect(published).toBeNull();
	});
});

describe("configuración de envío gratis", () => {
	const valid = {
		enabled: "on",
		minAmount: "50000.50",
		scope: "a Mendoza",
		placement: "both",
	};
	const saveShipping = async (changes: Record<string, string> = {}) => {
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const path = "/config/shipping";
		const response = await save(
			cookie,
			{ ...valid, ...changes },
			undefined,
			path,
		);
		return {
			response,
			published: (await publicConfig()).freeShipping,
			page: await (await app.request(path, { headers: { cookie } })).text(),
		};
	};

	it("publica el monto y lo muestra igual al volver", async () => {
		const { response, published, page } = await saveShipping();
		expect(response.headers.get("location")).toBe("/config/shipping?saved=1");
		expect(published).toEqual({
			minAmount: 50000.5,
			scope: "a Mendoza",
			placement: "both",
		});
		expect(page).toContain('value="50000.5"');
	});

	it("se puede guardar apagado y sin monto, pero no se publica", async () => {
		const { response, published } = await saveShipping({
			enabled: "",
			minAmount: "",
		});
		expect(response.status).toBe(303);
		expect(published).toBeNull();
	});

	it.each<[string, Record<string, string>]>([
		["activarlo sin monto", { minAmount: "" }],
		["un monto en cero", { minAmount: "0" }],
		["un monto negativo", { minAmount: "-1" }],
		["un monto mal escrito", { minAmount: "50.000,00" }],
		["un monto enorme", { minAmount: "99999999999" }],
		["una aclaración larga", { scope: "a".repeat(26) }],
		["un lugar desconocido", { placement: "popup" }],
	])("rechaza %s", async (_, changes) => {
		const { response, published } = await saveShipping(changes);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('role="alert"');
		expect(published).toBeNull();
	});
});

describe("configuración de preguntas frecuentes", () => {
	const valid = {
		enabled: "on",
		question0: "¿Hacen cambios?",
		answer0: "Sí.\r\nEscribinos.",
		question4: "¿Cómo se lava?",
		answer4: "Con agua fría.",
		scope4:
			"Calzas\r\nTops / Remeras\r\nhttps://x.com/productos/Calza-Luna/?variant=1",
	};
	const saveFaq = async (changes: Record<string, string> = {}) => {
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const path = "/config/faq";
		const response = await save(
			cookie,
			{ ...valid, ...changes },
			undefined,
			path,
		);
		return {
			response,
			published: (await publicConfig()).faq,
			page: await (await app.request(path, { headers: { cookie } })).text(),
		};
	};

	it("publica cada pregunta con sus productos y la muestra al volver", async () => {
		const { response, published, page } = await saveFaq();
		expect(response.headers.get("location")).toBe("/config/faq?saved=1");
		expect(published.questions).toEqual([
			{
				question: "¿Hacen cambios?",
				answer: "Sí.\nEscribinos.",
				categories: [],
				productHandles: [],
			},
			{
				question: "¿Cómo se lava?",
				answer: "Con agua fría.",
				categories: ["Calzas", "Tops / Remeras"],
				productHandles: ["calza-luna"],
			},
		]);
		expect(page).toContain("Calzas\nTops / Remeras\n/productos/calza-luna/");
		// Two questions and three places for more.
		expect(page).toContain('name="question4"');
		expect(page).not.toContain('name="question5"');
	});

	it("no la publica apagada", async () => {
		const { response, published } = await saveFaq({ enabled: "" });
		expect(response.status).toBe(303);
		expect(published).toBeNull();
	});

	it("escapa el HTML de lo que se escribe", async () => {
		const { page } = await saveFaq({ answer0: "</textarea><b>hola" });
		expect(page).not.toContain("</textarea><b>");
	});

	it.each<[string, Record<string, string>]>([
		["una pregunta sin respuesta", { answer0: "" }],
		["una respuesta sin pregunta", { question0: " " }],
		["una pregunta larga", { question0: "a".repeat(121) }],
		["una respuesta larga", { answer0: "a".repeat(1001) }],
		["un link que no es de producto", { scope0: "https://x.com/calzas/" }],
		[
			"activarlo sin preguntas",
			{ question0: "", answer0: "", question4: "", answer4: "", scope4: "" },
		],
	])("rechaza %s", async (_, changes) => {
		const { response, published } = await saveFaq(changes);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('role="alert"');
		expect(published).toBeNull();
	});
});

describe("configuración de talles", () => {
	const saveSizes = async (changes: Record<string, string> = {}) => {
		const { app, login, save, publicConfig } = setup();
		const { cookie } = await login();
		const path = "/config/sizes";
		const response = await save(
			cookie,
			{
				enabled: "on",
				title0: "Calzas",
				cells0: "Talle | Cintura\r\nS | 60 a 66\r\nM | 67,5",
				note0: "Medí sin apretar.",
				scope0: "Calzas",
				...changes,
			},
			undefined,
			path,
		);
		return {
			response,
			tables: (await publicConfig()).sizeGuide?.tables,
			page: await (await app.request(path, { headers: { cookie } })).text(),
		};
	};

	it("publica la tabla y la muestra igual al volver", async () => {
		const { response, tables, page } = await saveSizes();
		expect(response.headers.get("location")).toBe("/config/sizes?saved=1");
		expect(tables).toEqual([
			{
				title: "Calzas",
				columns: ["Talle", "Cintura"],
				rows: [
					["S", "60 a 66"],
					["M", "67,5"],
				],
				note: "Medí sin apretar.",
				categories: ["Calzas"],
				productHandles: [],
			},
		]);
		expect(page).toContain("Talle | Cintura\nS | 60 a 66\nM | 67,5");
	});

	it("acepta una tabla pegada desde una planilla", async () => {
		const { tables } = await saveSizes({
			cells0: "\tBusto\tLargo\t\r\nS\t80\t\t\r\n\r\nM\t84\r\n",
		});
		expect(tables[0].columns).toEqual(["Talle", "Busto", "Largo"]);
		expect(tables[0].rows).toEqual([
			["S", "80", ""],
			["M", "84", ""],
		]);
	});

	it.each<[string, Record<string, string>]>([
		["una tabla sin medidas", { cells0: "Talle | Cintura" }],
		["columnas sin separar", { cells0: "Talle Cintura\nS 60" }],
		["una línea con columnas de más", { cells0: "Talle | A\nS | 1 | 2" }],
		["demasiadas columnas", { cells0: "a|b|c|d|e|f|g|h|i\nS" }],
		["una celda larga", { cells0: `Talle | A\nS | ${"1".repeat(41)}` }],
		["un título sin tabla", { cells0: "" }],
		["activarlo sin tablas", { title0: "", cells0: "", note0: "", scope0: "" }],
	])("rechaza %s", async (_, changes) => {
		const { response, tables } = await saveSizes(changes);
		expect(response.status).toBe(400);
		expect(await response.text()).toContain('role="alert"');
		expect(tables).toBeUndefined();
	});
});

describe("reseñas", () => {
	const review = {
		productId: "55",
		productName: "Producto de prueba",
		rating: "4",
		author: "Ana",
		email: "Ana@Correo.example",
		comment: "Llegó bien y es cómodo.",
	};

	const open = async (settings: Record<string, string> = {}) => {
		const store = setup();
		const { cookie } = await store.login();
		await store.save(
			cookie,
			{ enabled: "on", acceptNew: "on", ...settings },
			undefined,
			"/config/reviews",
		);
		const send = (changes: Record<string, string> = {}, ip = "192.0.2.1") =>
			store.app.request("/widget/reviews/789", {
				method: "POST",
				headers: {
					origin: "https://tienda.example",
					"cf-connecting-ip": ip,
					"content-type": "application/x-www-form-urlencoded",
				},
				body: new URLSearchParams({ ...review, ...changes }).toString(),
			});
		const act = (id: string, action: string) =>
			store.save(cookie, { action }, undefined, `/config/reviews/${id}`);
		const shown = async () =>
			(await store.app.request("/widget/reviews/789/55")).json();
		const page = async () =>
			(
				await store.app.request("/config/reviews", { headers: { cookie } })
			).text();
		const webhook = (path: string, email: string) => {
			const body = JSON.stringify({
				store_id: 789,
				customer: { id: 4321, email },
			});
			return store.app.request(`/webhooks/${path}`, {
				method: "POST",
				headers: {
					"x-linkedstore-hmac-sha256": createHmac("sha256", env.clientSecret)
						.update(body)
						.digest("hex"),
				},
				body,
			});
		};
		return { ...store, cookie, send, act, shown, page, webhook };
	};

	it("se publica recién cuando la tienda la aprueba, y se puede ocultar", async () => {
		const { send, act, shown, page } = await open();
		const sent = await send();
		expect(sent.status).toBe(202);
		expect(sent.headers.get("access-control-allow-origin")).toBe("*");
		expect(await shown()).toMatchObject({ count: 0, reviews: [] });
		expect(await page()).toContain("Llegó bien y es cómodo.");

		await act("1", "publish");
		expect(await shown()).toEqual({
			average: 4,
			count: 1,
			reviews: [
				{
					author: "Ana",
					rating: 4,
					comment: "Llegó bien y es cómodo.",
					createdAt: "2026-12-22T15:00:00.000Z",
				},
			],
		});
		await act("1", "hide");
		expect(await shown()).toMatchObject({ count: 0 });
	});

	it("no guarda el email", async () => {
		const { send, reviews } = await open();
		await send();
		expect(JSON.stringify([...reviews]).toLowerCase()).not.toContain("correo");
	});

	it("acepta una sola por producto y email, sin delatar la anterior", async () => {
		const { send, reviews } = await open();
		await send();
		const repeated = await send({ email: " ana@correo.example " });
		expect(repeated.status).toBe(202);
		expect(reviews.size).toBe(1);
		await send({ productId: "56" });
		expect(reviews.size).toBe(2);
	});

	it.each<[string, Record<string, string>]>([
		["sin estrellas", { rating: "0" }],
		["con más de 5 estrellas", { rating: "6" }],
		["sin nombre", { author: " " }],
		["con un email incompleto", { email: "ana@correo" }],
		["sin texto", { comment: "" }],
		["con un texto larguísimo", { comment: "a".repeat(1001) }],
		["con un link", { comment: "Mirá https://spam.example ya" }],
		["sin producto", { productId: "" }],
	])("rechaza una reseña %s", async (_, changes) => {
		const { send, reviews } = await open();
		expect((await send(changes)).status).toBe(400);
		expect(reviews.size).toBe(0);
	});

	it("limita las que llegan de una misma dirección", async () => {
		const { send, reviews } = await open();
		for (let index = 0; index < 5; index++) {
			expect((await send({ email: `a${index}@x.example` })).status).toBe(202);
		}
		expect((await send({ email: "a5@x.example" })).status).toBe(429);
		expect((await send({ email: "a6@x.example" }, "192.0.2.2")).status).toBe(
			202,
		);
		expect(reviews.size).toBe(6);
	});

	it("deja de recibir si hay demasiadas sin revisar", async () => {
		const { send, reviews } = await open();
		for (let index = 0; index < MAX_PENDING; index++) {
			await send({ email: `a${index}@x.example` }, `ip${index}`);
		}
		expect((await send({ email: "otra@x.example" }, "otra")).status).toBe(429);
		expect(reviews.size).toBe(MAX_PENDING);
	});

	it("rechaza un envío enorme", async () => {
		const { send } = await open();
		expect((await send({ comment: "a".repeat(20_000) })).status).toBe(413);
	});

	it("no recibe ni muestra nada si está apagado", async () => {
		const off = await open({ enabled: "" });
		expect((await off.send()).status).toBe(404);
		expect((await off.app.request("/widget/reviews/789/55")).status).toBe(404);
		expect(await off.publicConfig()).toMatchObject({ reviews: null });

		const closed = await open({ acceptNew: "" });
		expect((await closed.send()).status).toBe(404);
		expect(await closed.publicConfig()).toMatchObject({
			reviews: { acceptNew: false },
		});
	});

	it("escapa el HTML de lo que escribe un desconocido", async () => {
		const { send, page } = await open();
		await send({ author: "<script>x</script>", comment: "<img src=x>" });
		const html = await page();
		expect(html).not.toContain("<script>x");
		expect(html).not.toContain("<img src=x>");
	});

	it("no deja revisar sin sesión ni desde otro sitio", async () => {
		const { send, save, cookie, reviews } = await open();
		await send();
		const path = "/config/reviews/1";
		const publish = { action: "publish" };
		expect((await save("", publish, undefined, path)).status).toBe(401);
		expect(
			(await save(cookie, publish, "https://malicioso.example", path)).status,
		).toBe(403);
		expect(reviews.get("1")?.published).toBe(false);
	});

	it("customers/redact borra solo las de ese cliente", async () => {
		const { send, webhook, reviews } = await open();
		await send();
		await send({ email: "otra@correo.example" });
		expect(
			(await webhook("customers-redact", "ana@correo.example")).status,
		).toBe(200);
		expect([...reviews.keys()]).toEqual(["2"]);
	});

	it("customers/data_request avisa a la tienda qué mandarle", async () => {
		const { send, webhook, page, save, cookie } = await open();
		await send();
		expect(await page()).not.toContain("pidió sus datos");
		await webhook("customers-data-request", "ana@correo.example");
		expect(await page()).toContain("Es el cliente 4321");
		await save(
			cookie,
			{ customer: "4321" },
			undefined,
			"/config/reviews/data-request",
		);
		expect(await page()).not.toContain("pidió sus datos");
	});
});

describe("webhooks de privacidad", () => {
	const send = (
		app: ReturnType<typeof setup>["app"],
		path: string,
		signingSecret: string,
	) => {
		const body = JSON.stringify({ store_id: 789 });
		return app.request(`/webhooks/${path}`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				"x-linkedstore-hmac-sha256": createHmac("sha256", signingSecret)
					.update(body)
					.digest("hex"),
			},
			body,
		});
	};

	it("store/redact borra la tienda y cierra sus sesiones", async () => {
		const { app, login, stores } = setup();
		const { cookie } = await login();
		expect((await send(app, "store-redact", env.clientSecret)).status).toBe(
			200,
		);
		expect(stores.size).toBe(0);
		const response = await app.request("/config", { headers: { cookie } });
		expect(response.headers.get("location")).toBe("/auth/start");
	});

	it.each(["store-redact", "customers-redact", "customers-data-request"])(
		"%s exige una firma válida",
		async (path) => {
			const { app, login, stores } = setup();
			await login();
			expect((await send(app, path, "otro-secreto")).status).toBe(401);
			expect(stores.size).toBe(1);
			expect((await send(app, path, env.clientSecret)).status).toBe(200);
		},
	);
});

describe.skipIf(!process.env.TEST_DATABASE_URL)("Postgres", async () => {
	const repository = process.env.TEST_DATABASE_URL
		? await createPostgresRepository(process.env.TEST_DATABASE_URL)
		: undefined;
	afterAll(() => repository?.close());

	it("guarda, actualiza y borra una tienda", async () => {
		if (!repository) return;
		const storeId = "9000000001";
		const installation = {
			storeId,
			accessTokenEncrypted: "x",
			scope: "write_scripts",
		};
		const settings = { enabled: true, count: 3, minPrice: 1500.5 };

		await repository.deleteStore(storeId);
		await repository.saveInstallation(installation);
		expect(await repository.getInstallments(storeId)).toBeNull();

		await repository.saveInstallments(storeId, settings);
		await repository.saveInstallments(storeId, { ...settings, count: 6 });
		// Reinstalling keeps the settings.
		await repository.saveInstallation(installation);
		expect(await repository.getInstallments(storeId)).toEqual({
			...settings,
			count: 6,
		});

		const promo = {
			enabled: true,
			tiers: [{ quantity: 2, percent: 10, label: "Más elegido" }],
			categories: ["Vinos"],
			productHandles: ["malbec-x6"],
			includeOnSale: false,
		};
		await repository.saveQuantityPromo(storeId, promo);
		await repository.saveQuantityPromo(storeId, { ...promo, enabled: false });
		expect(await repository.getQuantityPromo(storeId)).toEqual({
			...promo,
			enabled: false,
		});

		const banner = {
			enabled: true,
			message: "Semana del Malbec",
			endsAt: "2027-01-11T02:59:00.000Z",
			coupon: "MALBEC15",
			placement: "both",
		} as const;
		await repository.saveCountdownBanner(storeId, banner);
		expect(await repository.getCountdownBanner(storeId)).toEqual(banner);
		await repository.saveCountdownBanner(storeId, { ...banner, endsAt: null });
		expect(await repository.getCountdownBanner(storeId)).toEqual({
			...banner,
			endsAt: null,
		});

		const shipping = {
			enabled: true,
			minAmount: 50000.5,
			scope: "a Mendoza",
			placement: "both",
		} as const;
		await repository.saveFreeShipping(storeId, shipping);
		expect(await repository.getFreeShipping(storeId)).toEqual(shipping);
		const off = { ...shipping, enabled: false, minAmount: null };
		await repository.saveFreeShipping(storeId, off);
		expect(await repository.getFreeShipping(storeId)).toEqual(off);

		const scope = { categories: ["Calzas"], productHandles: ["calza-luna"] };
		const faq = {
			enabled: true,
			questions: [{ question: "¿Cambios?", answer: "Sí.\nSiempre.", ...scope }],
		};
		await repository.saveFaq(storeId, { ...faq, enabled: false });
		await repository.saveFaq(storeId, faq);
		expect(await repository.getFaq(storeId)).toEqual(faq);

		const sizes = {
			enabled: true,
			tables: [
				{
					title: "Calzas",
					columns: ["Talle", "Cintura"],
					rows: [["S", "60"]],
					note: "",
					...scope,
				},
			],
		};
		await repository.saveSizeGuide(storeId, { enabled: false, tables: [] });
		await repository.saveSizeGuide(storeId, sizes);
		expect(await repository.getSizeGuide(storeId)).toEqual(sizes);

		const popup = {
			enabled: true,
			title: "Un cupón para vos",
			message: "",
			coupon: "HOLA10",
			endsAt: "2027-01-11T02:59:00.000Z",
			delaySeconds: 5,
		};
		await repository.saveCouponPopup(storeId, popup);
		expect(await repository.getCouponPopup(storeId)).toEqual(popup);
		await repository.saveCouponPopup(storeId, { ...popup, endsAt: null });
		expect(await repository.getCouponPopup(storeId)).toEqual({
			...popup,
			endsAt: null,
		});

		const slider = {
			enabled: true,
			title: "",
			format: "vertical",
			videos: [
				{
					type: "youtube",
					id: "YE7VzlLtp-4",
					title: "Uno",
					categories: ["Tintos"],
					productHandles: [],
				},
				{
					type: "file",
					src: "https://x.com/a.mp4",
					poster: null,
					title: "",
					categories: [],
					productHandles: ["malbec-x6"],
				},
			],
		} satisfies VideoSliderSettings;
		await repository.saveVideoSlider(storeId, slider);
		await repository.saveVideoSlider(storeId, { ...slider, title: "Videos" });

		const wheel = {
			enabled: true,
			title: "Girá y ganá",
			message: "",
			prizes: [
				{ label: "10% OFF", coupon: "RULETA10", condition: "", slices: 4 },
			],
			emptySlices: 2,
			endsAt: "2027-01-11T02:59:00.000Z",
			delaySeconds: 5,
		};
		await repository.savePrizeWheel(storeId, { ...wheel, endsAt: null });
		await repository.savePrizeWheel(storeId, wheel);
		expect(await repository.getPrizeWheel(storeId)).toEqual(wheel);
		expect(await repository.getVideoSlider(storeId)).toEqual({
			...slider,
			title: "Videos",
		});

		const reviewSettings = { enabled: true, acceptNew: true };
		await repository.saveReviewSettings(storeId, {
			...reviewSettings,
			acceptNew: false,
		});
		await repository.saveReviewSettings(storeId, reviewSettings);
		expect(await repository.getReviewSettings(storeId)).toEqual(reviewSettings);
		const review = {
			productId: "55",
			productName: "Producto de prueba",
			author: "Ana",
			emailKey: "clave-a",
			rating: 5,
			comment: "Primera\nlínea",
		};
		for (const changes of [
			{},
			{ comment: "Repetida" },
			{ emailKey: "clave-b", rating: 4 },
			{ emailKey: "clave-c", rating: 1 },
		]) {
			expect(
				await repository.addReview(storeId, { ...review, ...changes }),
			).toBe(true);
		}
		const pending = await repository.getPendingReviews(storeId);
		expect(pending.map(({ rating }) => rating)).toEqual([5, 4, 1]);
		expect(pending[0]).toMatchObject({
			productName: "Producto de prueba",
			comment: "Primera\nlínea",
			published: false,
			dataRequestCustomer: null,
		});
		await repository.setReviewPublished("1", pending[0].id, true);
		expect((await repository.getProductReviews(storeId, "55")).count).toBe(0);
		await repository.setReviewPublished(storeId, pending[0].id, true);
		await repository.setReviewPublished(storeId, pending[1].id, true);
		expect(await repository.getProductReviews(storeId, "55")).toMatchObject({
			average: 4.5,
			count: 2,
			reviews: [{ rating: 4 }, { rating: 5 }],
		});
		expect(await repository.getPublishedReviews(storeId, 1)).toMatchObject({
			total: 2,
			reviews: [{ rating: 4 }, { rating: 5 }],
		});
		expect((await repository.getPublishedReviews(storeId, 2)).reviews).toEqual(
			[],
		);
		await repository.requestCustomerReviews(storeId, "clave-a", "4321");
		expect(await repository.getRequestedReviews(storeId)).toMatchObject([
			{ rating: 5, dataRequestCustomer: "4321" },
		]);
		await repository.closeDataRequest(storeId, "4321");
		expect(await repository.getRequestedReviews(storeId)).toEqual([]);
		await repository.deleteCustomerReviews(storeId, "clave-a");
		await repository.deleteReview(storeId, pending[1].id);
		expect((await repository.getProductReviews(storeId, "55")).count).toBe(0);

		await repository.deleteStore(storeId);
		expect(await repository.getPrizeWheel(storeId)).toBeNull();
		expect(await repository.getPendingReviews(storeId)).toEqual([]);
		expect(await repository.getReviewSettings(storeId)).toBeNull();
		expect(await repository.getVideoSlider(storeId)).toBeNull();
		expect(await repository.getCouponPopup(storeId)).toBeNull();
		expect(await repository.getFaq(storeId)).toBeNull();
		expect(await repository.getSizeGuide(storeId)).toBeNull();
		expect(await repository.getFreeShipping(storeId)).toBeNull();
		expect(await repository.getCountdownBanner(storeId)).toBeNull();
		expect(await repository.getQuantityPromo(storeId)).toBeNull();
		expect(await repository.hasInstallation(storeId)).toBe(false);
		expect(await repository.getInstallments(storeId)).toBeNull();
	});
});
