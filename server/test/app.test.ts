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
import type { FreeShippingSettings } from "../src/shipping.ts";
import type { SizeGuideSettings } from "../src/sizes.ts";
import type { VideoSliderSettings } from "../src/videos.ts";

const env = {
	appId: "123",
	clientSecret: "test-client-secret",
	publicUrl: "https://widgets.example",
	sessionSecret: "s".repeat(32),
	tokenEncryptionKey: Buffer.alloc(32, 7),
};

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
		deleteStore: async (id) => {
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
	return { repository, stores };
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
	const { repository, stores } = createMemoryRepository();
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

	return { app, stores, fetchFn, login, save, publicConfig };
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
			products:
				"https://tienda.example/productos/malbec-x6/?variant=1\n/productos/aceite-2-l",
		});
		expect(response.headers.get("location")).toBe("/config/quantity?saved=1");
		expect(quantityPromo).toEqual({
			tiers: [
				{ quantity: 2, percent: 10, label: "" },
				{ quantity: 3, percent: 15, label: "Más conveniente" },
			],
			productHandles: ["malbec-x6", "aceite-2-l"],
			includeOnSale: false,
		});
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
			{ products: "https://tienda.example/vinos" },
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

describe("configuración del slider de videos", () => {
	const valid = {
		enabled: "on",
		title: "Conocé la bodega",
		format: "horizontal",
		position: "bottom",
		link0: "https://www.youtube.com/watch?v=YE7VzlLtp-4&t=10s",
		title0: "La cosecha",
		link2: "https://cdn.x.com/videos/bodega.mp4?v=2",
		poster2: "https://cdn.x.com/bodega.jpg",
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
			position: "bottom",
			videos: [
				{ type: "youtube", id: "YE7VzlLtp-4", title: "La cosecha" },
				{
					type: "file",
					src: "https://cdn.x.com/videos/bodega.mp4?v=2",
					poster: "https://cdn.x.com/bodega.jpg",
					title: "",
				},
			],
		});
		expect(page).toContain(
			'value="https://www.youtube.com/watch?v=YE7VzlLtp-4"',
		);
		expect(page).toContain('value="https://cdn.x.com/videos/bodega.mp4?v=2"');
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
		["un link de Instagram", { link0: "https://www.instagram.com/reel/abc/" }],
		["un texto que no es un link", { link0: "mi video" }],
		["un archivo sin https", { link2: "http://cdn.x.com/bodega.mp4" }],
		["una portada sin https", { poster2: "http://cdn.x.com/bodega.jpg" }],
		["un título sin video", { title1: "Falta el link" }],
		["un video repetido", { link1: "https://youtu.be/YE7VzlLtp-4" }],
		["un título largo", { title: "a".repeat(61) }],
		["un formato desconocido", { format: "cuadrado" }],
		["un lugar desconocido", { position: "medio" }],
		["activarlo sin videos", { link0: "", title0: "", link2: "", poster2: "" }],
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
			position: "top",
			videos: [
				{ type: "youtube", id: "YE7VzlLtp-4", title: "Uno" },
				{
					type: "file",
					src: "https://x.com/a.mp4",
					poster: null,
					title: "",
				},
			],
		} satisfies VideoSliderSettings;
		await repository.saveVideoSlider(storeId, slider);
		await repository.saveVideoSlider(storeId, { ...slider, title: "Videos" });
		expect(await repository.getVideoSlider(storeId)).toEqual({
			...slider,
			title: "Videos",
		});

		await repository.deleteStore(storeId);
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
