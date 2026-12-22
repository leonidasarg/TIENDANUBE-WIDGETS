export type Env = {
	appId: string;
	clientSecret: string;
	publicUrl: string;
	port: number;
	databaseUrl: string;
	sessionSecret: string;
	/** 32 bytes, for AES-256. */
	tokenEncryptionKey: Buffer;
};

export function readEnv(source: NodeJS.ProcessEnv): Env {
	const required = (name: string) => {
		const value = source[name];
		if (!value) throw new Error(`Falta la variable de entorno ${name}`);
		return value;
	};

	const sessionSecret = required("SESSION_SECRET");
	if (sessionSecret.length < 32) {
		throw new Error("SESSION_SECRET tiene que tener al menos 32 caracteres");
	}

	const encodedKey = required("TOKEN_ENCRYPTION_KEY");
	// `openssl rand -hex 32` gives hex. Render generates base64.
	const tokenEncryptionKey = Buffer.from(
		encodedKey,
		/^[0-9a-f]{64}$/i.test(encodedKey) ? "hex" : "base64",
	);
	if (tokenEncryptionKey.length !== 32) {
		throw new Error(
			"TOKEN_ENCRYPTION_KEY tiene que ser de 32 bytes, en hexadecimal o base64",
		);
	}

	return {
		appId: required("TIENDANUBE_APP_ID"),
		clientSecret: required("TIENDANUBE_CLIENT_SECRET"),
		publicUrl: new URL(
			// Render sets RENDER_EXTERNAL_URL. PUBLIC_URL wins with an own domain.
			source.PUBLIC_URL || source.RENDER_EXTERNAL_URL || required("PUBLIC_URL"),
		).origin,
		port: Number(source.PORT ?? 3000),
		databaseUrl: required("DATABASE_URL"),
		sessionSecret,
		tokenEncryptionKey,
	};
}
