import { createApiServer } from "../apps/api/dist/app.js";
import { readApiConfig } from "../apps/api/dist/config.js";

const server = createApiServer(readApiConfig());
let readyPromise = null;

const ensureServerReady = async () => {
  readyPromise ??= Promise.resolve(server.ready());
  await readyPromise;
};

export default async function handler(request, response) {
  await ensureServerReady();
  server.server.emit("request", request, response);
}
