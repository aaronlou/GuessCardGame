import { createApp } from "./app.js";
import { readConfig } from "./config.js";

const config = readConfig();
const app = await createApp({ config });

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "Shutting down 词不达意 API");
  await app.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(
    {
      aiConfigured: Boolean(config.deepseek.apiKey),
      model: config.deepseek.model,
      webDist: config.webDist,
    },
    "词不达意 API is ready",
  );
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
