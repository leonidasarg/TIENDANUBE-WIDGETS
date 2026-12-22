/**
 * Counts uses per key in memory, so nothing about the visitor is stored. The
 * count starts over when the server restarts.
 */
export function createRateLimit({
	max,
	windowMs,
	maxKeys = 10_000,
}: { max: number; windowMs: number; maxKeys?: number }) {
	const uses = new Map<string, { count: number; resetsAt: number }>();

	/** Whether this use is within the limit. */
	return (key: string, now = Date.now()): boolean => {
		const current = uses.get(key);
		if (current && current.resetsAt > now) {
			current.count += 1;
			return current.count <= max;
		}
		// Deleted first, so that the map stays sorted by age.
		uses.delete(key);
		for (const [oldKey, { resetsAt }] of uses) {
			if (resetsAt > now && uses.size < maxKeys) break;
			uses.delete(oldKey);
		}
		uses.set(key, { count: 1, resetsAt: now + windowMs });
		return true;
	};
}
