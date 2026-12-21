import { buildApp } from "./app.js";
import { readEnv } from "./env.js";

const env = readEnv();
const app = await buildApp(env);

app
  .listen({ port: env.PORT, host: env.HOST })
  .then((address) => app.log.info(`marketplace api listening on ${address}`))
  .catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
