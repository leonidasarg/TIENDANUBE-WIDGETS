import { describe, expect, it } from "vitest";
import { readEnv } from "../src/env.ts";

const key = Buffer.alloc(32, 7);
const base = {
	TIENDANUBE_APP_ID: "123",
	TIENDANUBE_CLIENT_SECRET: "secret",
	DATABASE_URL: "postgres://localhost/widgets",
	SESSION_SECRET: "s".repeat(32),
	TOKEN_ENCRYPTION_KEY: key.toString("base64"),
	RENDER_EXTERNAL_URL: "https://app.onrender.com",
};

describe("variables de entorno", () => {
	it("acepta la clave en base64 y en hexadecimal", () => {
		for (const encoding of ["base64", "hex"] as const) {
			const env = readEnv({
				...base,
				TOKEN_ENCRYPTION_KEY: key.toString(encoding),
			});
			expect(env.tokenEncryptionKey).toEqual(key);
		}
		expect(() => readEnv({ ...base, TOKEN_ENCRYPTION_KEY: "corta" })).toThrow();
	});

	it("prefiere el dominio propio a la dirección de Render", () => {
		expect(readEnv(base).publicUrl).toBe("https://app.onrender.com");
		expect(
			readEnv({ ...base, PUBLIC_URL: "https://widgets.example/" }).publicUrl,
		).toBe("https://widgets.example");
		expect(() => readEnv({ ...base, RENDER_EXTERNAL_URL: undefined })).toThrow(
			"PUBLIC_URL",
		);
	});
});
