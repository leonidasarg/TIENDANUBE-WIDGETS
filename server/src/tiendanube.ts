const TIENDANUBE = "https://www.tiendanube.com";

export function authorizeUrl(appId: string, state: string): string {
	const url = new URL(`/apps/${appId}/authorize`, TIENDANUBE);
	url.searchParams.set("state", state);
	return url.toString();
}

export type TokenResponse = {
	storeId: string;
	accessToken: string;
	scope: string;
};

/** Trades the code from the OAuth redirect (valid for 5 minutes) for a token. */
export async function exchangeCode(
	{ appId, clientSecret }: { appId: string; clientSecret: string },
	code: string,
	fetchFn: typeof fetch = fetch,
): Promise<TokenResponse> {
	const response = await fetchFn(`${TIENDANUBE}/apps/authorize/token`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"User-Agent": `tiendanube-widgets (${appId})`,
		},
		body: JSON.stringify({
			client_id: appId,
			client_secret: clientSecret,
			grant_type: "authorization_code",
			code,
		}),
		signal: AbortSignal.timeout(10_000),
	});

	const body = (await response.json().catch(() => null)) as Record<
		string,
		unknown
	> | null;
	const storeId = String(body?.user_id ?? "");
	// A rejected code can come back as a 200 with an `error` field.
	if (
		!response.ok ||
		typeof body?.access_token !== "string" ||
		!/^\d+$/.test(storeId)
	) {
		throw new Error(
			`Tiendanube rejected the authorization code (HTTP ${response.status}, ${String(body?.error ?? "no error field")})`,
		);
	}

	return {
		storeId,
		accessToken: body.access_token,
		scope: String(body.scope ?? ""),
	};
}
