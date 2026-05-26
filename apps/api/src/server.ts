import { readApiConfig } from "./config.js";
import { createApiServer } from "./app.js";

const config = readApiConfig();
const server = createApiServer(config);

try {
  await server.listen({
    host: "0.0.0.0",
    port: config.port
  });
} catch (error) {
  server.log.error(error);
  process.exit(1);
}
