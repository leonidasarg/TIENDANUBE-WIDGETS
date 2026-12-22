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

	const encryptionKey = required("TOKEN_ENCRYPTION_KEY");
	if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
		throw new Error(
			"TOKEN_ENCRYPTION_KEY tiene que tener 64 caracteres hexadecimales",
		);
	}

	return {
		appId: required("TIENDANUBE_APP_ID"),
		clientSecret: required("TIENDANUBE_CLIENT_SECRET"),
		publicUrl: new URL(required("PUBLIC_URL")).origin,
		port: Number(source.PORT ?? 3000),
		databaseUrl: required("DATABASE_URL"),
		sessionSecret,
		tokenEncryptionKey: Buffer.from(encryptionKey, "hex"),
	};
}
