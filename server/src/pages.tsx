import type { Child } from "hono/jsx";
import type {
	BannerPlacement,
	VideoFormat,
	VideoPosition,
} from "../../shared/widget-config.ts";
import {
	type CountdownBannerForm,
	MAX_COUPON,
	MAX_MESSAGE,
} from "./countdown.ts";
import { type FaqForm, MAX_ANSWER, MAX_QUESTION } from "./faq.ts";
import {
	type InstallmentsSettings,
	MAX_COUNT,
	MIN_COUNT,
} from "./installments.ts";
import {
	type CouponPopupForm,
	MAX_DELAY,
	MAX_POPUP_COUPON,
	MAX_POPUP_MESSAGE,
	MAX_POPUP_TITLE,
} from "./popup.ts";
import {
	MAX_LABEL,
	MAX_PERCENT,
	MAX_QUANTITY,
	MIN_QUANTITY,
	type QuantityPromoForm,
} from "./quantity.ts";
import type { ReviewSettings, StoredReview } from "./reviews.ts";
import { type FreeShippingForm, MAX_SCOPE } from "./shipping.ts";
import { MAX_NOTE, MAX_TITLE, type SizeGuideForm } from "./sizes.ts";
import {
	MAX_SLIDER_TITLE,
	MAX_VIDEO_TITLE,
	type VideoSliderForm,
} from "./videos.ts";
import {
	MAX_CONDITION,
	MAX_PRIZE_LABEL,
	MAX_SLICES,
	MAX_WHEEL_COUPON,
	MAX_WHEEL_DELAY,
	MAX_WHEEL_MESSAGE,
	MAX_WHEEL_TITLE,
	MIN_SLICES,
	type PrizeWheelForm,
	type PrizeWheelSettings,
	totalSlices,
} from "./wheel.ts";

const CSS = `
	:root { color-scheme: light; }
	* { box-sizing: border-box; }
	body { margin: 0; background: #f4f5f7; color: #1c1f26; font: 16px/1.5 system-ui, sans-serif; }
	main { max-width: 560px; margin: 0 auto; padding: 40px 20px; }
	h1 { margin: 0 0 8px; font-size: 24px; line-height: 1.25; }
	p { margin: 0 0 16px; }
	form { margin-top: 24px; padding: 24px; background: #fff; border: 1px solid #dfe2e8; border-radius: 12px; }
	label { display: block; font-weight: 600; }
	.check { display: flex; gap: 10px; align-items: center; margin-bottom: 20px; }
	.check input { width: 20px; height: 20px; margin: 0; }
	.help { margin: 2px 0 8px; font-size: 14px; color: #5a6070; }
	input[type=number] { width: 100%; margin-bottom: 20px; padding: 10px 12px; font: inherit; border: 1px solid #8a90a0; border-radius: 8px; }
	button { padding: 11px 20px; font: inherit; font-weight: 600; color: #fff; background: #0050c3; border: 0; border-radius: 8px; cursor: pointer; }
	button:hover { background: #003f9b; }
	:focus-visible { outline: 3px solid #7fb0ff; outline-offset: 2px; }
	.notice { display: block; margin-top: 16px; padding: 12px 16px; border-radius: 8px; }
	.ok { background: #e3f5e8; color: #14532d; }
	.error { background: #fde8e8; color: #7f1d1d; }
	a { color: #0050c3; }
	nav { display: flex; flex-wrap: wrap; gap: 4px 20px; margin-bottom: 28px; }
	nav a { padding: 6px 0; font-weight: 600; }
	nav a[aria-current] { color: #1c1f26; text-decoration: none; border-bottom: 3px solid #0050c3; }
	fieldset { margin: 0 0 16px; padding: 14px 16px 16px; border: 1px solid #dfe2e8; border-radius: 8px; }
	legend { padding: 0 6px; font-weight: 600; }
	.tier { display: grid; grid-template-columns: 1fr 1fr 2fr; gap: 12px; }
	.tier label { font-size: 14px; }
	.tier input { width: 100%; margin: 4px 0 0; font-weight: 400; }
	input[type=text], input[type=datetime-local], textarea { width: 100%; padding: 10px 12px; font: inherit; border: 1px solid #8a90a0; border-radius: 8px; }
	textarea { min-height: 96px; margin-bottom: 20px; }
	input.field { margin-bottom: 20px; }
	.option { display: flex; gap: 10px; align-items: center; padding: 6px 0; font-weight: 400; }
	.option input { width: 20px; height: 20px; margin: 0; }
	.for-categories, .for-products { margin-top: 12px; }
	.for-categories textarea, .for-products textarea { margin-bottom: 0; }
	form:not(:has([value=categories]:checked)) .for-categories, form:not(:has([value=products]:checked)) .for-products { display: none; }
	.item label { margin-top: 12px; font-size: 14px; }
	.item textarea { margin: 4px 0 0; }
	.item input { margin-top: 4px; font-weight: 400; }
	.item .help { margin-top: 0; }
	.prize { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; align-items: end; }
	.item input[type=number] { margin-bottom: 0; }
	.odds { margin-bottom: 4px; font-size: 14px; }
	.odds-list { margin: 0 0 20px; padding-left: 20px; font-size: 14px; }
	.short { min-height: 60px; }
	.cells { min-height: 150px; font: 14px/1.6 ui-monospace, monospace; white-space: pre; overflow-x: auto; }
	li { margin-bottom: 6px; }
	h2 { margin: 36px 0 8px; font-size: 20px; line-height: 1.3; }
	.review { margin-top: 16px; padding: 16px 20px; background: #fff; border: 1px solid #dfe2e8; border-radius: 12px; }
	.review p { margin: 0 0 6px; overflow-wrap: anywhere; }
	.review .comment { white-space: pre-line; }
	.review form { margin: 0; padding: 0; border: 0; }
	.stars { color: #8a5300; letter-spacing: 2px; }
	.actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-start; margin-top: 12px; }
	button.plain { color: #0050c3; background: #fff; box-shadow: inset 0 0 0 1px #0050c3; }
	button.plain:hover { background: #eaf1fd; }
	button.danger { margin-top: 8px; background: #a31515; }
	button.danger:hover { background: #7f1010; }
	summary { padding: 11px 4px; font-weight: 600; color: #a31515; cursor: pointer; }
	.pages { display: flex; gap: 20px; margin-top: 16px; }
	@media (max-width: 480px) { .tier { grid-template-columns: 1fr 1fr; } .tier label:last-child { grid-column: 1 / -1; } }
`;

function Layout({ title, children }: { title: string; children: Child }) {
	return (
		<html lang="es">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<title>{title}</title>
				<style>{CSS}</style>
			</head>
			<body>
				<main>{children}</main>
			</body>
		</html>
	);
}

const WIDGETS = [
	{ id: "installments", href: "/config", name: "Cuotas" },
	{ id: "quantity", href: "/config/quantity", name: "Promos por cantidad" },
	{ id: "banner", href: "/config/banner", name: "Banner" },
	{ id: "shipping", href: "/config/shipping", name: "Envío gratis" },
	{ id: "faq", href: "/config/faq", name: "Preguntas frecuentes" },
	{ id: "sizes", href: "/config/sizes", name: "Talles" },
	{ id: "popup", href: "/config/popup", name: "Popup" },
	{ id: "videos", href: "/config/videos", name: "Videos" },
	{ id: "reviews", href: "/config/reviews", name: "Reseñas" },
	{ id: "wheel", href: "/config/wheel", name: "Ruleta" },
] as const;

function WidgetNav({ current }: { current: (typeof WIDGETS)[number]["id"] }) {
	return (
		<nav aria-label="Widgets">
			{WIDGETS.map(({ id, href, name }) => (
				<a
					key={id}
					href={href}
					aria-current={current === id ? "page" : undefined}
				>
					{name}
				</a>
			))}
		</nav>
	);
}

function Notices({ saved, error }: { saved: boolean; error?: string }) {
	return (
		<>
			{saved && (
				<output class="notice ok">
					Guardado. La tienda lo refleja en un minuto, aproximadamente.
				</output>
			)}
			{error && (
				<p class="notice error" role="alert">
					{error}
				</p>
			)}
		</>
	);
}

export function InstallmentsPage({
	settings,
	saved = false,
	error,
}: {
	settings: InstallmentsSettings;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Cuotas sin interés">
			<WidgetNav current="installments" />
			<h1>Cuotas sin interés</h1>
			<p>
				Muestra el valor de cada cuota al lado del precio, en la página de
				producto.
			</p>
			<p>
				Activá primero las cuotas en tu medio de pago. Este widget solo las
				anuncia: si no están activas, el checkout no las va a ofrecer.
			</p>
			<Notices saved={saved} error={error} />
			<form method="post" action="/config">
				<label class="check">
					<input type="checkbox" name="enabled" checked={settings.enabled} />
					Mostrar en la tienda
				</label>

				<label for="count">Cantidad de cuotas sin interés</label>
				<p class="help" id="count-help">
					La misma cantidad que ofrecés en tu medio de pago.
				</p>
				<input
					id="count"
					type="number"
					name="count"
					min={MIN_COUNT}
					max={MAX_COUNT}
					required
					value={settings.count}
					aria-describedby="count-help"
				/>

				<label for="minPrice">Precio mínimo del producto</label>
				<p class="help" id="min-help">
					En productos más baratos no se muestra. Con 0 se muestra en todos.
				</p>
				<input
					id="minPrice"
					type="number"
					name="minPrice"
					min="0"
					step="0.01"
					value={settings.minPrice}
					aria-describedby="min-help"
				/>

				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

const APPLIES_TO = [
	{ value: "all", name: "Toda la tienda" },
	{ value: "categories", name: "Determinadas categorías" },
	{ value: "products", name: "Determinados productos" },
] as const;

export function QuantityPromoPage({
	form,
	saved = false,
	error,
}: {
	form: QuantityPromoForm;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Promos por cantidad">
			<WidgetNav current="quantity" />
			<h1>Promos por cantidad</h1>
			<p>
				Muestra en la página de producto cuánto se ahorra llevando 2, 3 o más
				unidades, con un botón para agregarlas al carrito.
			</p>
			<p>
				El descuento lo hace Tiendanube, este widget lo muestra. Antes de
				activarlo, creá la promoción en tu administrador:
			</p>
			<ol>
				<li>
					Entrá a <b>Descuentos &gt; Promociones</b> y creá una automática, sin
					código.
				</li>
				<li>
					Elegí <b>Descuento progresivo por cantidad</b> y cargá las mismas
					cantidades y porcentajes que acá.
				</li>
				<li>
					Aplicala a lo mismo que elijas acá: toda la tienda, categorías o
					productos.
				</li>
			</ol>
			<Notices saved={saved} error={error} />
			<form method="post" action="/config/quantity">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>

				<p class="help">
					Para tener menos opciones, dejá vacías la cantidad y el descuento.
				</p>
				{form.tiers.map((tier, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the rows are fixed
					<fieldset key={`tier${index}`}>
						<legend>Opción {index + 1}</legend>
						<div class="tier">
							<label>
								Unidades
								<input
									type="number"
									name={`quantity${index}`}
									min={MIN_QUANTITY}
									max={MAX_QUANTITY}
									value={tier.quantity}
								/>
							</label>
							<label>
								Descuento %
								<input
									type="number"
									name={`percent${index}`}
									min="1"
									max={MAX_PERCENT}
									value={tier.percent}
								/>
							</label>
							<label>
								Etiqueta (opcional)
								<input
									type="text"
									name={`label${index}`}
									maxlength={MAX_LABEL}
									value={tier.label}
								/>
							</label>
						</div>
					</fieldset>
				))}

				<fieldset>
					<legend>¿Dónde se aplica?</legend>
					{APPLIES_TO.map(({ value, name }) => (
						<label key={value} class="option">
							<input
								type="radio"
								name="appliesTo"
								value={value}
								checked={form.appliesTo === value}
							/>
							{name}
						</label>
					))}
					<div class="for-categories">
						<label for="categories">Categorías</label>
						<p class="help" id="categories-help">
							El nombre de cada categoría, uno por línea.
						</p>
						<textarea
							id="categories"
							name="categories"
							aria-describedby="categories-help"
						>
							{form.categories}
						</textarea>
					</div>
					<div class="for-products">
						<label for="products">Productos</label>
						<p class="help" id="products-help">
							El link de cada producto, uno por línea.
						</p>
						<textarea
							id="products"
							name="products"
							aria-describedby="products-help"
						>
							{form.products}
						</textarea>
					</div>
				</fieldset>

				<label class="check">
					<input
						type="checkbox"
						name="includeOnSale"
						checked={form.includeOnSale}
					/>
					Mostrar también en productos con precio promocional
				</label>
				<p class="help">
					Marcalo solo si la promoción de Tiendanube los incluye y calcula el
					descuento sobre el precio promocional.
				</p>

				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

const PLACEMENTS: [BannerPlacement, string][] = [
	["bar", "Barra superior, en toda la tienda"],
	["product", "Página de producto, arriba del precio"],
	["both", "En los dos lugares"],
];

export function CountdownBannerPage({
	form,
	ended = false,
	saved = false,
	error,
}: {
	form: CountdownBannerForm;
	/** The banner is on, but its date has passed. */
	ended?: boolean;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Banner con cuenta regresiva">
			<WidgetNav current="banner" />
			<h1>Banner con cuenta regresiva</h1>
			<p>
				Anuncia una oferta con un reloj hasta la fecha de fin y un cupón para
				copiar. Sin fecha ni cupón, sirve como mensaje de aviso.
			</p>
			<Notices saved={saved} error={error} />
			{ended && (
				<p class="notice error">
					La fecha de fin ya pasó, así que el banner no se muestra. Cargá otra
					fecha para volver a mostrarlo.
				</p>
			)}
			<form method="post" action="/config/banner">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>

				<label for="message">Texto</label>
				<p class="help" id="message-help">
					Hasta {MAX_MESSAGE} caracteres, para que entre en el celular.
				</p>
				<input
					id="message"
					class="field"
					type="text"
					name="message"
					maxlength={MAX_MESSAGE}
					required
					value={form.message}
					aria-describedby="message-help"
				/>

				<label for="endsAt">Fecha y hora de fin (opcional)</label>
				<p class="help" id="ends-help">
					Hora de Argentina. El reloj es el mismo para todos y al llegar a cero
					el banner se oculta. Si la dejás vacía, se muestra sin reloj hasta que
					lo apagues.
				</p>
				<input
					id="endsAt"
					class="field"
					type="datetime-local"
					name="endsAt"
					value={form.endsAt}
					aria-describedby="ends-help"
				/>

				<label for="coupon">Código de cupón (opcional)</label>
				<p class="help" id="coupon-help">
					Crealo antes en tu administrador, en <b>Descuentos &gt; Cupones</b>,
					con la misma fecha de fin. El banner lo muestra, pero no lo crea.
					Hasta {MAX_COUPON} caracteres, para que entre en el celular.
				</p>
				<input
					id="coupon"
					class="field"
					type="text"
					name="coupon"
					maxlength={MAX_COUPON}
					autocomplete="off"
					value={form.coupon}
					aria-describedby="coupon-help"
				/>

				<fieldset>
					<legend>Dónde se muestra</legend>
					{PLACEMENTS.map(([value, name]) => (
						<label class="option" key={value}>
							<input
								type="radio"
								name="placement"
								value={value}
								checked={form.placement === value}
							/>
							{name}
						</label>
					))}
				</fieldset>

				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

const SHIPPING_PLACEMENTS: [BannerPlacement, string][] = [
	["bar", "Barra inferior, en toda la tienda, con lo que falta"],
	["product", "Etiqueta en la página de producto"],
	["both", "En los dos lugares"],
];

export function FreeShippingPage({
	form,
	saved = false,
	error,
}: {
	form: FreeShippingForm;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Envío gratis">
			<WidgetNav current="shipping" />
			<h1>Envío gratis</h1>
			<p>
				Muestra cuánto le falta a cada cliente para llegar al envío gratis, a
				medida que suma productos al carrito.
			</p>
			<p>
				El envío gratis lo da Tiendanube, este widget lo anuncia. Antes de
				activarlo, crealo en tu administrador, en{" "}
				<b>Descuentos &gt; Envío gratis</b>, con el mismo monto que acá.
			</p>
			<Notices saved={saved} error={error} />
			<form method="post" action="/config/shipping">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>

				<label for="minAmount">Monto mínimo de compra</label>
				<p class="help" id="amount-help">
					El mismo que cargaste en Tiendanube. Si lo cambiás allá, cambialo
					también acá.
				</p>
				<input
					id="minAmount"
					type="number"
					name="minAmount"
					min="0.01"
					step="0.01"
					value={form.minAmount}
					aria-describedby="amount-help"
				/>

				<label for="scope">Aclaración (opcional)</label>
				<p class="help" id="scope-help">
					Si el envío gratis tiene límites, decilos acá. Por ejemplo, con "a
					Mendoza" se lee "Te faltan $20.000 para el envío gratis a Mendoza".
					Hasta {MAX_SCOPE} caracteres.
				</p>
				<input
					id="scope"
					class="field"
					type="text"
					name="scope"
					maxlength={MAX_SCOPE}
					value={form.scope}
					aria-describedby="scope-help"
				/>

				<fieldset>
					<legend>Dónde se muestra</legend>
					<p class="help">
						Algunas plantillas, como Ipanema, ya anuncian el envío gratis en el
						producto y en el carrito cuando no tiene límites de zona ni de
						categoría. En ese caso, elegí solo la barra.
					</p>
					{SHIPPING_PLACEMENTS.map(([value, name]) => (
						<label class="option" key={value}>
							<input
								type="radio"
								name="placement"
								value={value}
								checked={form.placement === value}
							/>
							{name}
						</label>
					))}
				</fieldset>

				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

function ScopeField({ name, value }: { name: string; value: string }) {
	return (
		<>
			<label for={name}>Dónde se muestra</label>
			<p class="help" id={`${name}-help`}>
				Nombres de categorías o links de productos, uno por línea. Si el
				producto está en una subcategoría, poné el nombre de la subcategoría.
				Vacío: en todos los productos.
			</p>
			<textarea
				id={name}
				class="short"
				name={name}
				aria-describedby={`${name}-help`}
			>
				{value}
			</textarea>
		</>
	);
}

export function FaqPage({
	form,
	saved = false,
	error,
}: {
	form: FaqForm;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Preguntas frecuentes">
			<WidgetNav current="faq" />
			<h1>Preguntas frecuentes</h1>
			<p>
				Muestra en la página de producto una lista de preguntas que se abren al
				tocarlas. Cada una puede ir en todos los productos, en una categoría o
				en un producto.
			</p>
			<p>
				Algunas plantillas, como Ipanema, ya traen una sección de preguntas
				frecuentes para la página de producto. Usá una de las dos, para no
				repetirlas.
			</p>
			<Notices saved={saved} error={error} />
			<form method="post" action="/config/faq">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>
				<p class="help">
					Para borrar una pregunta, vaciá sus campos. Al guardar aparecen más
					lugares.
				</p>
				{form.questions.map((item, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the order is fixed
					<fieldset class="item" key={`question${index}`}>
						<legend>Pregunta {index + 1}</legend>
						<label>
							Pregunta
							<input
								type="text"
								name={`question${index}`}
								maxlength={MAX_QUESTION}
								placeholder={
									index === 0 ? "Ejemplo: ¿Puedo cambiar el talle?" : undefined
								}
								value={item.question}
							/>
						</label>
						<label for={`answer${index}`}>Respuesta</label>
						<textarea
							id={`answer${index}`}
							name={`answer${index}`}
							maxlength={MAX_ANSWER}
						>
							{item.answer}
						</textarea>
						<ScopeField name={`scope${index}`} value={item.scope} />
					</fieldset>
				))}
				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

const CELLS_EXAMPLE = `Ejemplo:
Talle | Cintura (cm) | Cadera (cm)
S | 60 a 66 | 88 a 94
M | 67 a 73 | 95 a 101`;

export function SizeGuidePage({
	form,
	saved = false,
	error,
}: {
	form: SizeGuideForm;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Tabla de talles">
			<WidgetNav current="sizes" />
			<h1>Tabla de talles</h1>
			<p>
				Agrega "Tabla de talles" en la página de producto, debajo de los medios
				de pago. Según la plantilla, queda arriba de las variantes (Ipanema) o
				debajo del botón de compra (Patagonia). Se abre ahí mismo, con las
				medidas de esa prenda.
			</p>
			<p>
				Algunas plantillas, como Ipanema, ya permiten poner un link a una guía
				de talles, la misma para toda la tienda. Si usás este widget, sacá ese
				link.
			</p>
			<Notices saved={saved} error={error} />
			<form method="post" action="/config/sizes">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>
				<p class="help">
					Si un producto tiene su propia tabla, se muestra esa. Si no, la de su
					categoría. Si tampoco hay, la que dejaste para todos. Para borrar una
					tabla, vaciá sus campos. Al guardar aparece lugar para otra.
				</p>
				{form.tables.map((table, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the order is fixed
					<fieldset class="item" key={`table${index}`}>
						<legend>Tabla {index + 1}</legend>
						<label>
							Título (opcional)
							<input
								type="text"
								name={`title${index}`}
								maxlength={MAX_TITLE}
								placeholder={index === 0 ? "Ejemplo: Calzas" : undefined}
								value={table.title}
							/>
						</label>
						<label for={`cells${index}`}>Medidas</label>
						<p class="help" id={`cells${index}-help`}>
							Copiá y pegá la tabla desde Excel o Google Sheets, o separá las
							columnas con una barra |. La primera línea son los títulos.
						</p>
						<textarea
							id={`cells${index}`}
							class="cells"
							name={`cells${index}`}
							aria-describedby={`cells${index}-help`}
							placeholder={index === 0 ? CELLS_EXAMPLE : undefined}
						>
							{table.cells}
						</textarea>
						<label for={`note${index}`}>Cómo medirse (opcional)</label>
						<textarea
							id={`note${index}`}
							class="short"
							name={`note${index}`}
							maxlength={MAX_NOTE}
						>
							{table.note}
						</textarea>
						<ScopeField name={`scope${index}`} value={table.scope} />
					</fieldset>
				))}
				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

export function CouponPopupPage({
	form,
	ended = false,
	replaced = false,
	saved = false,
	error,
}: {
	form: CouponPopupForm;
	/** The popup is on, but its date has passed. */
	ended?: boolean;
	/** The popup is on, but the prize wheel is too. */
	replaced?: boolean;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Popup con cupón">
			<WidgetNav current="popup" />
			<h1>Popup con cupón</h1>
			<p>
				Una ventana con un cupón para copiar. Cada cliente la ve una sola vez
				por visita, y nunca mientras está pagando.
			</p>
			<p>
				Para volver a verla cuando la pruebes, abrí la tienda en una ventana de
				incógnito.
			</p>
			<Notices saved={saved} error={error} />
			{ended && (
				<p class="notice error">
					La fecha de fin ya pasó, así que el popup no se muestra. Cargá otra
					fecha para volver a mostrarlo.
				</p>
			)}
			{replaced && (
				<p class="notice error">
					La <a href="/config/wheel">ruleta de premios</a> está encendida, así
					que el popup no aparece. Apagala para volver a mostrarlo.
				</p>
			)}
			<form method="post" action="/config/popup">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>

				<label for="title">Título</label>
				<p class="help" id="title-help">
					Hasta {MAX_POPUP_TITLE} caracteres.
				</p>
				<input
					id="title"
					class="field"
					type="text"
					name="title"
					maxlength={MAX_POPUP_TITLE}
					required
					value={form.title}
					aria-describedby="title-help"
				/>

				<label for="message">Texto (opcional)</label>
				<p class="help" id="message-help">
					Si el cupón tiene condiciones, como una compra mínima, decilas acá.
					Hasta {MAX_POPUP_MESSAGE} caracteres.
				</p>
				<input
					id="message"
					class="field"
					type="text"
					name="message"
					maxlength={MAX_POPUP_MESSAGE}
					value={form.message}
					aria-describedby="message-help"
				/>

				<label for="coupon">Código de cupón</label>
				<p class="help" id="coupon-help">
					Crealo antes en tu administrador, en <b>Descuentos &gt; Cupones</b>.
					El popup lo muestra, pero no lo crea ni revisa que exista.
				</p>
				<input
					id="coupon"
					class="field"
					type="text"
					name="coupon"
					maxlength={MAX_POPUP_COUPON}
					autocomplete="off"
					value={form.coupon}
					aria-describedby="coupon-help"
				/>

				<label for="endsAt">Fecha y hora de fin (opcional)</label>
				<p class="help" id="ends-help">
					Hora de Argentina, la misma que tiene el cupón. Desde ese momento el
					popup deja de aparecer. Si la dejás vacía, aparece hasta que lo
					apagues.
				</p>
				<input
					id="endsAt"
					class="field"
					type="datetime-local"
					name="endsAt"
					value={form.endsAt}
					aria-describedby="ends-help"
				/>

				<label for="delaySeconds">Segundos de espera</label>
				<p class="help" id="delay-help">
					Cuánto tarda en aparecer desde que se abre la página, de 0 a{" "}
					{MAX_DELAY}.
				</p>
				<input
					id="delaySeconds"
					type="number"
					name="delaySeconds"
					min="0"
					max={MAX_DELAY}
					step="1"
					required
					value={form.delaySeconds}
					aria-describedby="delay-help"
				/>

				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

const VIDEO_FORMATS: [VideoFormat, string][] = [
	["horizontal", "Horizontales, como los de YouTube"],
	["vertical", "Verticales, como los Shorts"],
];

const VIDEO_POSITIONS: [VideoPosition, string][] = [
	["bottom", "Abajo de todas las secciones"],
	["top", "Arriba de todas las secciones"],
];

export function VideoSliderPage({
	form,
	saved = false,
	error,
}: {
	form: VideoSliderForm;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Slider de videos">
			<WidgetNav current="videos" />
			<h1>Slider de videos</h1>
			<p>
				Muestra varios videos en la página de inicio, uno al lado del otro, para
				pasar con el dedo o con flechas. Se reproducen ahí mismo, con sonido, al
				tocarlos.
			</p>
			<p>
				Si querés mostrar un solo video, fijate antes si tu plantilla trae una
				sección <b>Video</b>. Ipanema la tiene.
			</p>
			<Notices saved={saved} error={error} />
			<form method="post" action="/config/videos">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>

				<label for="title">Título (opcional)</label>
				<p class="help" id="title-help">
					Hasta {MAX_SLIDER_TITLE} caracteres.
				</p>
				<input
					id="title"
					class="field"
					type="text"
					name="title"
					maxlength={MAX_SLIDER_TITLE}
					value={form.title}
					aria-describedby="title-help"
				/>

				<fieldset>
					<legend>Formato de los videos</legend>
					{VIDEO_FORMATS.map(([value, name]) => (
						<label class="option" key={value}>
							<input
								type="radio"
								name="format"
								value={value}
								checked={form.format === value}
							/>
							{name}
						</label>
					))}
				</fieldset>

				<fieldset>
					<legend>Dónde se muestra en el inicio</legend>
					{VIDEO_POSITIONS.map(([value, name]) => (
						<label class="option" key={value}>
							<input
								type="radio"
								name="position"
								value={value}
								checked={form.position === value}
							/>
							{name}
						</label>
					))}
				</fieldset>

				<p class="help">
					Los videos de YouTube tienen que ser públicos o no listados. Los links
					de Instagram, TikTok y Vimeo no se pueden mostrar. Para usar un
					archivo propio, pegá un link https:// que termine en .mp4. Para borrar
					un video, vaciá sus campos. Al guardar aparecen más lugares.
				</p>
				{form.videos.map((video, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the order is fixed
					<fieldset class="item" key={`video${index}`}>
						<legend>Video {index + 1}</legend>
						<label>
							Link de YouTube o del archivo
							<input
								type="text"
								inputmode="url"
								name={`link${index}`}
								autocomplete="off"
								value={video.link}
							/>
						</label>
						<label>
							Título (opcional)
							<input
								type="text"
								name={`title${index}`}
								maxlength={MAX_VIDEO_TITLE}
								value={video.title}
							/>
						</label>
						<label>
							Link de la portada (opcional, solo para archivos)
							<input
								type="text"
								inputmode="url"
								name={`poster${index}`}
								autocomplete="off"
								value={video.poster}
							/>
						</label>
					</fieldset>
				))}
				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

/** Such as "22/12/2026", in Argentine time (UTC-3 all year round). */
const reviewDate = (createdAt: string) =>
	new Date(Date.parse(createdAt) - 3 * 3_600_000)
		.toISOString()
		.slice(0, 10)
		.split("-")
		.reverse()
		.join("/");

function ReviewItem({
	review,
	children,
}: { review: StoredReview; children?: Child }) {
	const { productName, author, rating, comment, createdAt } = review;
	return (
		<article class="review">
			<p>
				<b>{productName}</b>
			</p>
			<p>
				<span class="stars" role="img" aria-label={`${rating} de 5 estrellas`}>
					{"★".repeat(rating)}
					{"☆".repeat(5 - rating)}
				</span>{" "}
				{author}, {reviewDate(createdAt)}
			</p>
			<p class="comment">{comment}</p>
			{children}
		</article>
	);
}

function ReviewActions({ review }: { review: StoredReview }) {
	const action = `/config/reviews/${review.id}`;
	return (
		<div class="actions">
			<form method="post" action={action}>
				{review.published ? (
					<button class="plain" type="submit" name="action" value="hide">
						Ocultar
					</button>
				) : (
					<button type="submit" name="action" value="publish">
						Publicar
					</button>
				)}
			</form>
			<details>
				<summary>Borrar</summary>
				<form method="post" action={action}>
					<button class="danger" type="submit" name="action" value="delete">
						Sí, borrar para siempre
					</button>
				</form>
			</details>
		</div>
	);
}

export function ReviewsPage({
	settings,
	pending,
	published,
	total,
	page,
	pages,
	requested,
	saved = false,
}: {
	settings: ReviewSettings;
	pending: StoredReview[];
	/** The current page of the published ones. */
	published: StoredReview[];
	total: number;
	page: number;
	pages: number;
	/** Reviews of customers who asked for their data. */
	requested: StoredReview[];
	saved?: boolean;
}) {
	const customers = [
		...new Set(requested.map((review) => review.dataRequestCustomer ?? "")),
	];
	return (
		<Layout title="Reseñas de clientes">
			<WidgetNav current="reviews" />
			<h1>Reseñas de clientes</h1>
			<p>
				Muestra en cada producto las estrellas y las opiniones de tus clientes,
				con un formulario para dejar la suya. Ninguna se publica hasta que la
				apruebes acá.
			</p>
			<p>
				La app no comprueba si la persona compró el producto. Publicá también
				las críticas: si solo aparecen las buenas, las estrellas engañan a quien
				compra.
			</p>
			<Notices saved={saved} />

			{customers.map((customer) => (
				<section key={customer}>
					<h2>Un cliente pidió sus datos</h2>
					<p>
						Es el cliente {customer} de Tiendanube. Mandale una copia de lo que
						escribió, que es todo lo que la app guarda de esa persona, junto con
						una clave que reemplaza a su email.
					</p>
					{requested
						.filter((review) => review.dataRequestCustomer === customer)
						.map((review) => (
							<ReviewItem key={review.id} review={review} />
						))}
					<form method="post" action="/config/reviews/data-request">
						<input type="hidden" name="customer" value={customer} />
						<button type="submit">Ya se los mandé</button>
					</form>
				</section>
			))}

			<form method="post" action="/config/reviews">
				<label class="check">
					<input type="checkbox" name="enabled" checked={settings.enabled} />
					Mostrar en la tienda
				</label>
				<label class="check">
					<input
						type="checkbox"
						name="acceptNew"
						checked={settings.acceptNew}
					/>
					Recibir reseñas nuevas
				</label>
				<button type="submit">Guardar</button>
			</form>

			<h2>Para revisar ({pending.length})</h2>
			{pending.length === 0 && <p>No hay reseñas esperando.</p>}
			{pending.map((review) => (
				<ReviewItem key={review.id} review={review}>
					<ReviewActions review={review} />
				</ReviewItem>
			))}

			<h2>Publicadas ({total})</h2>
			{total === 0 && <p>Todavía no publicaste ninguna.</p>}
			{published.map((review) => (
				<ReviewItem key={review.id} review={review}>
					<ReviewActions review={review} />
				</ReviewItem>
			))}
			{pages > 1 && (
				<nav class="pages" aria-label="Páginas de reseñas publicadas">
					{page > 1 && (
						<a href={`/config/reviews?page=${page - 1}`}>Más nuevas</a>
					)}
					{page < pages && (
						<a href={`/config/reviews?page=${page + 1}`}>Más viejas</a>
					)}
				</nav>
			)}
		</Layout>
	);
}

export function PrizeWheelPage({
	form,
	odds,
	ended = false,
	saved = false,
	error,
}: {
	form: PrizeWheelForm;
	/** What is saved, to say how often each prize comes out. */
	odds?: Pick<PrizeWheelSettings, "prizes" | "emptySlices">;
	/** The wheel is on, but its date has passed. */
	ended?: boolean;
	saved?: boolean;
	error?: string;
}) {
	return (
		<Layout title="Ruleta de premios">
			<WidgetNav current="wheel" />
			<h1>Ruleta de premios</h1>
			<p>
				Una ventana con una ruleta. El cliente la gira y se lleva el cupón que
				le toca, sin dejar su email. Se abre una vez por visita, nunca mientras
				está pagando, y cada cliente puede girarla una vez cada 30 días.
			</p>
			<p>
				Los premios son cupones que creás antes en tu administrador, en{" "}
				<b>Descuentos &gt; Cupones</b>. Ahí elegís:
			</p>
			<ul>
				<li>Cuánto descuenta: un porcentaje, un monto fijo o el envío.</li>
				<li>
					Dónde vale: toda la tienda, algunas categorías o algunos productos.
				</li>
				<li>
					Cuántas veces se usa. Conviene limitarlo a una por cliente, porque los
					códigos se pueden compartir.
				</li>
			</ul>
			<p>
				La ruleta muestra los cupones, pero no los crea ni revisa que existan.
				Mientras está encendida, el popup con cupón no aparece.
			</p>
			<Notices saved={saved} error={error} />
			{ended && (
				<p class="notice error">
					La fecha de fin ya pasó, así que la ruleta no se muestra. Cargá otra
					fecha para volver a mostrarla.
				</p>
			)}
			<form method="post" action="/config/wheel">
				<label class="check">
					<input type="checkbox" name="enabled" checked={form.enabled} />
					Mostrar en la tienda
				</label>

				<label for="title">Título</label>
				<p class="help" id="title-help">
					Hasta {MAX_WHEEL_TITLE} caracteres.
				</p>
				<input
					id="title"
					class="field"
					type="text"
					name="title"
					maxlength={MAX_WHEEL_TITLE}
					required
					value={form.title}
					aria-describedby="title-help"
				/>

				<label for="message">Texto (opcional)</label>
				<p class="help" id="message-help">
					Hasta {MAX_WHEEL_MESSAGE} caracteres.
				</p>
				<input
					id="message"
					class="field"
					type="text"
					name="message"
					maxlength={MAX_WHEEL_MESSAGE}
					value={form.message}
					aria-describedby="message-help"
				/>

				<h2>Premios</h2>
				<p class="help">
					Todas las porciones son iguales y tienen la misma chance. Para que un
					premio salga más seguido, dale más porciones. En total van entre{" "}
					{MIN_SLICES} y {MAX_SLICES}. Dejá vacíos los premios que no uses.
				</p>
				{form.prizes.map((prize, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: the rows are fixed
					<fieldset class="item" key={`prize${index}`}>
						<legend>Premio {index + 1}</legend>
						<div class="prize">
							<label>
								Nombre, como "10% OFF"
								<input
									type="text"
									name={`label${index}`}
									maxlength={MAX_PRIZE_LABEL}
									value={prize.label}
								/>
							</label>
							<label>
								Porciones
								<input
									type="number"
									name={`slices${index}`}
									min="1"
									max={MAX_SLICES}
									value={prize.slices}
								/>
							</label>
						</div>
						<label>
							Código de cupón
							<input
								type="text"
								name={`coupon${index}`}
								maxlength={MAX_WHEEL_COUPON}
								autocomplete="off"
								value={prize.coupon}
							/>
						</label>
						<label>
							Dónde vale y condiciones (opcional)
							<input
								type="text"
								name={`condition${index}`}
								maxlength={MAX_CONDITION}
								placeholder="Solo en vinos tintos, desde $30.000"
								value={prize.condition}
							/>
						</label>
					</fieldset>
				))}
				<p class="help">
					Si el cupón es para algunas categorías o productos, aclaralo en las
					condiciones: Tiendanube lo acepta solo si todo el carrito está
					incluido.
				</p>

				<label for="emptySlices">Porciones sin premio</label>
				<p class="help" id="empty-help">
					Dicen "Sin premio". Con 0, todos ganan algo.
				</p>
				<input
					id="emptySlices"
					type="number"
					name="emptySlices"
					min="0"
					max={MAX_SLICES - 1}
					required
					value={form.emptySlices}
					aria-describedby="empty-help"
				/>

				{odds && <WheelOdds {...odds} />}

				<label for="endsAt">Fecha y hora de fin (opcional)</label>
				<p class="help" id="ends-help">
					Hora de Argentina, la misma que tienen los cupones. Desde ese momento
					la ruleta deja de aparecer. Si la dejás vacía, aparece hasta que la
					apagues.
				</p>
				<input
					id="endsAt"
					class="field"
					type="datetime-local"
					name="endsAt"
					value={form.endsAt}
					aria-describedby="ends-help"
				/>

				<label for="delaySeconds">Segundos de espera</label>
				<p class="help" id="delay-help">
					Cuánto tarda en aparecer desde que se abre la página, de 0 a{" "}
					{MAX_WHEEL_DELAY}.
				</p>
				<input
					id="delaySeconds"
					type="number"
					name="delaySeconds"
					min="0"
					max={MAX_WHEEL_DELAY}
					step="1"
					required
					value={form.delaySeconds}
					aria-describedby="delay-help"
				/>

				<button type="submit">Guardar</button>
			</form>
		</Layout>
	);
}

function WheelOdds({
	prizes,
	emptySlices,
}: Pick<PrizeWheelSettings, "prizes" | "emptySlices">) {
	const total = totalSlices({ prizes, emptySlices });
	const rows = prizes.map(({ label, slices }) => ({ label, slices }));
	if (emptySlices > 0) rows.push({ label: "Sin premio", slices: emptySlices });
	return (
		<>
			<p class="odds">
				<b>Con lo último que guardaste, sale:</b>
			</p>
			<ul class="odds-list">
				{rows.map(({ label, slices }) => (
					<li key={label}>
						{label}: {slices} de cada {total} giros
					</li>
				))}
			</ul>
		</>
	);
}

export function MessagePage({
	title,
	message,
}: { title: string; message: string }) {
	return (
		<Layout title={title}>
			<h1>{title}</h1>
			<p>{message}</p>
			<p>
				<a href="/auth/start">Volver a intentar</a>
			</p>
		</Layout>
	);
}
