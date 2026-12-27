# Widgets para Tiendanube

App privada de Tiendanube que agrega widgets a la tienda con [NubeSDK](https://nuvemshop.dev/apps/nube-sdk/overview).

| Widget | Qué muestra | Dónde |
| --- | --- | --- |
| Cuotas sin interés | "3 cuotas sin interés de $6.666,67" | Debajo del precio |
| Promos por cantidad | "Llevando 2 · 10% OFF", con etiquetas como "Más elegido", y un botón que agrega esa cantidad | Arriba del botón de compra |
| Banner con cuenta regresiva | Un texto, el reloj hasta la fecha de fin y un cupón para copiar. Sin fecha, sirve como aviso | Barra superior, arriba del precio o en los dos |
| Envío gratis | "Te faltan $20.000 para el envío gratis", con una barra de avance, y la etiqueta "Envío gratis desde $50.000" | Barra inferior, debajo del botón de compra o en los dos |
| Preguntas frecuentes | Preguntas que se abren al tocarlas, para todos los productos, una categoría o un producto | Debajo del cálculo de envío |
| Tabla de talles | "Tabla de talles", que se abre con las medidas de esa prenda y cómo medirse | Debajo de los medios de pago: arriba de las variantes en Ipanema, debajo del botón de compra en Patagonia |
| Popup con cupón | Un título, un texto y un cupón para copiar, una sola vez por visita | Ventana sobre cualquier página, menos el checkout |
| Slider de videos | Videos de YouTube, de Instagram o archivos .mp4 uno al lado del otro, horizontales o verticales, que se reproducen ahí mismo, para todos los productos, una categoría o un producto | Debajo de la descripción |
| Reseñas de clientes | Promedio de estrellas, opiniones y un formulario para dejar la propia. La tienda aprueba cada una antes de publicarla | Debajo del nombre del producto (promedio) y arriba de los productos relacionados, o del pie si no hay |
| Ruleta de premios | Una ruleta que el cliente gira para llevarse uno de los cupones cargados, sin dejar su email | Ventana sobre cualquier página, menos el checkout |

El widget de cuotas solo anuncia. Las cuotas se activan en el medio de pago (Pago Nube, Mercado Pago). NubeSDK no informa cuántas ofrece la tienda, así que la cantidad se carga en la configuración de la app y tiene que coincidir.

El widget de promos tampoco aplica el descuento: lo hace una promoción de Tiendanube del tipo "Descuento progresivo por cantidad", automática, con las mismas cantidades, los mismos porcentajes y el mismo alcance (toda la tienda, categorías o productos). Así la app no necesita más permisos.

Después de agregar, el widget pide abrir el carrito. Tiendanube lo ignora si la tienda tiene `store.quick_cart` en `false`, como Patagonia en Vinos del Cardón, y por eso también muestra un botón "Ver carrito". Patagonia ya muestra su propia tabla de la promoción arriba del widget, y NubeSDK no permite ocultarla.

El banner se oculta solo al llegar la fecha de fin, que es la misma para todos los visitantes. El cupón se crea aparte, en Tiendanube, con la misma fecha: la app no sabe si el código existe. El reloj usa [signals](https://www.npmjs.com/package/@tiendanube/nube-sdk-signals), que cambian solo los números sin volver a dibujar el banner.

El widget de envío gratis anuncia el que la tienda crea en Tiendanube (**Descuentos > Envío gratis**), con el mismo monto. Si hay límites de zona o de medio de envío, se aclaran en la configuración. El checkout compara el mínimo después de los descuentos, y la barra también. Cuando el envío gratis no tiene límites, Patagonia ya muestra un aviso en el carrito, e Ipanema uno en el producto y otro en el carrito: en Ipanema alcanza con la barra.

Las preguntas frecuentes, los talles y los videos eligen los productos por nombre de categoría (sin distinguir mayúsculas ni acentos) o por link. En los talles gana la tabla del producto, después la de su categoría y después la general. Ipanema ya trae una sección de preguntas frecuentes y un link a una guía de talles, los mismos para todos los productos: conviene usar una cosa o la otra.

El popup recuerda en el navegador que ya se mostró, por 4 horas desde la última página abierta, así no se repite en cada pestaña. Si el navegador no deja guardar ese dato, no aparece. No pide ni guarda datos de los clientes. El cupón se crea aparte, en Tiendanube.

El slider de videos usa los componentes `Carousel` y `Video` de NubeSDK. En Ipanema la descripción puede estar dos veces en la página: el slider se ve solo en la primera. Carga los reproductores recién cuando el cliente llega al slider, y solo los de los videos a la vista: al pasar de video, el anterior se detiene. Los videos se cargan por link, porque la app no guarda archivos. Los de Instagram usan la tarjeta que da Instagram para insertar publicaciones, dentro de un `Iframe`: la cuenta tiene que ser pública, sin límite de edad (las de bebidas alcohólicas suelen tenerlo) y permitir insertar. Con música con derechos, puede que el video solo se vea en Instagram. TikTok y Vimeo no tienen reproductor en NubeSDK.

Las reseñas llegan por un formulario abierto a cualquiera, así que ninguna se publica sin aprobación en `/config/reviews`. Además se acepta una por producto y email, 5 por hora desde la misma dirección IP, sin links, y hasta 200 sin revisar por tienda. La app no comprueba la compra: eso necesita permiso para leer pedidos y reinstalar la app.

La ruleta entrega cupones que la tienda ya creó en Tiendanube. El porcentaje, los productos o categorías y el límite de usos se eligen ahí; la app no sabe si el código existe. Todas las porciones miden lo mismo y tienen la misma chance: un premio sale más seguido si ocupa más porciones, así que lo que se ve es la probabilidad real. Se abre una vez por visita, como el popup, y se gira una vez cada 30 días por navegador. Quien borra los datos del navegador puede girar otra vez, y los códigos viajan en la configuración pública, así que conviene limitar los usos de cada cupón. Mientras la ruleta está encendida, el popup no aparece.

## Partes

- `server/`: login con Tiendanube, página de configuración, webhooks de privacidad y la configuración pública que lee el widget. Node y Postgres.
- `storefront/`: el script de NubeSDK. NubeSDK [corre un solo script por app](https://github.com/TiendaNube/nube-sdk/issues/611), así que todos los widgets van en este mismo archivo.
- `shared/`: el formato de la configuración que comparten los dos.

## Desarrollo

Hace falta Node 22 y un Postgres.

```sh
npm install
cp .env.example .env    # completar los valores
npm run dev:server
PUBLIC_URL=http://localhost:3000 npm run dev:storefront
```

`dev:storefront` sirve el widget en `http://localhost:8080/main.min.js`, la dirección que pide el modo desarrollo del Portal de Partners.

Controles: `npm run lint`, `npm run typecheck` y `npm test`. Las pruebas de Postgres corren si está definida `TEST_DATABASE_URL`.

## Configuración en el Portal de Partners

Permisos: **Scripts** y **Productos (solo lectura)**. Cambiarlos después obliga a reinstalar la app en cada tienda.

| Campo | Valor |
| --- | --- |
| URL de la app | `PUBLIC_URL/config` |
| URL de redirección | `PUBLIC_URL/auth/callback` |
| Webhook store/redact | `PUBLIC_URL/webhooks/store-redact` |
| Webhook customers/redact | `PUBLIC_URL/webhooks/customers-redact` |
| Webhook customers/data_request | `PUBLIC_URL/webhooks/customers-data-request` |

## Publicar

1. Servidor en Render: crear un Blueprint con este repositorio (lee `render.yaml`) y cargar `TIENDANUBE_CLIENT_SECRET` y `DATABASE_URL`. Con un dominio propio, sumar `PUBLIC_URL`. En otro hosting: definir las variables de `.env.example`, `npm ci && npm run build`, y arrancar con `npm start`. Las tablas se crean solas, en el esquema `widgets`.
2. Widget: `PUBLIC_URL=https://... npm run build -w storefront` y subir `storefront/dist/main.min.js` como versión del script, con "Usa NubeSDK" activado e instalación automática. La URL del servidor queda dentro del archivo: si cambia, hay que volver a compilarlo y subirlo.

## Datos y seguridad

- El Client Secret y las claves van solo como variables de entorno.
- El token de cada tienda se guarda cifrado (AES-256-GCM).
- `store/redact` borra todo lo de la tienda.
- De los compradores, la app guarda solo sus reseñas: nombre, puntaje, texto, producto, fecha y una clave derivada del email (HMAC), nunca el email. La dirección IP se usa en memoria para el límite por hora y no se guarda.
- `customers/redact` borra las reseñas de ese email. `customers/data_request` las muestra en `/config/reviews`, para que la tienda se las mande al cliente.
- La clave del email depende de `TOKEN_ENCRYPTION_KEY`. Si se cambia, los pedidos de privacidad dejan de encontrar las reseñas anteriores, y hay que borrarlas a mano.
