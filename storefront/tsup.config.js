import { defineConfig } from "tsup";

const serverUrl = process.env.PUBLIC_URL;
if (!serverUrl) {
	throw new Error(
		"Falta PUBLIC_URL: la URL del servidor de donde el widget lee su configuración",
	);
}

export default defineConfig({
	entry: ["src/main.tsx"],
	format: ["esm"],
	target: "esnext",
	clean: true,
	minify: true,
	splitting: false,
	// The store loads a single file, so every dependency goes inside.
	noExternal: [/.*/],
	define: { __SERVER_URL__: JSON.stringify(new URL(serverUrl).origin) },
	esbuildOptions(options) {
		options.alias = {
			"@tiendanube/nube-sdk-jsx/dist/jsx-runtime":
				"@tiendanube/nube-sdk-jsx/jsx-runtime",
		};
	},
	outExtension: () => ({ js: ".min.js" }),
});
