import type { Child } from "hono/jsx";
import {
	type InstallmentsSettings,
	MAX_COUNT,
	MIN_COUNT,
} from "./installments.ts";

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
			<h1>Cuotas sin interés</h1>
			<p>
				Muestra el valor de cada cuota al lado del precio, en la página de
				producto.
			</p>
			<p>
				Activá primero las cuotas en tu medio de pago. Este widget solo las
				anuncia: si no están activas, el checkout no las va a ofrecer.
			</p>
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
