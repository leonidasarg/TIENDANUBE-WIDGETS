import { defineConfig } from "vitest/config";

export default defineConfig({
	define: { __SERVER_URL__: JSON.stringify("https://widgets.example") },
});
