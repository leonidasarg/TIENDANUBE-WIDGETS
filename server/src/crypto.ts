import {
	createCipheriv,
	createDecipheriv,
	createHmac,
	randomBytes,
	timingSafeEqual,
} from "node:crypto";

const IV_BYTES = 12;
const TAG_BYTES = 16;

/** AES-256-GCM. The result packs iv + auth tag + ciphertext in base64. */
export function encrypt(plaintext: string, key: Buffer): string {
	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv("aes-256-gcm", key, iv);
	const ciphertext = Buffer.concat([
		cipher.update(plaintext, "utf8"),
		cipher.final(),
	]);
	return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
		"base64",
	);
}

export function decrypt(packed: string, key: Buffer): string {
	const data = Buffer.from(packed, "base64");
	const decipher = createDecipheriv(
		"aes-256-gcm",
		key,
		data.subarray(0, IV_BYTES),
		{ authTagLength: TAG_BYTES },
	);
	decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
	return Buffer.concat([
		decipher.update(data.subarray(IV_BYTES + TAG_BYTES)),
		decipher.final(),
	]).toString("utf8");
}

/** Checks the signature Tiendanube sends in `x-linkedstore-hmac-sha256`. */
export function isValidWebhookSignature(
	rawBody: string,
	signature: string | undefined,
	clientSecret: string,
): boolean {
	if (!signature) return false;
	const expected = Buffer.from(
		createHmac("sha256", clientSecret).update(rawBody).digest("hex"),
	);
	const received = Buffer.from(signature);
	return (
		received.length === expected.length && timingSafeEqual(received, expected)
	);
}
