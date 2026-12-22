import { serve } from "@hono/node-server";
import { createApp } from "./app.tsx";
import { readEnv } from "./env.ts";
import { createPostgresRepository } from "./repository.ts";

const env = readEnv(process.env);
const repository = await createPostgresRepository(env.databaseUrl);
const app = createApp({ env, repository });

const server = serve({ fetch: app.fetch, port: env.port }, () => {
	console.log(`Servidor listo en ${env.publicUrl} (puerto ${env.port})`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
	process.on(signal, () => {
		server.close(async () => {
			await repository.close();
			process.exit(0);
		});
	});
}
