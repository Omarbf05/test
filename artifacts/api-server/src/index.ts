import app from "./app";
import { logger } from "./lib/logger";
import { startPriceEngine } from "./lib/priceEngine";
import { seedIfEmpty } from "./lib/seed";
import { registerTelegramWebhook } from "./lib/telegram";

function publicBaseUrl(): string {
  const domains = process.env["REPLIT_DOMAINS"]?.split(",") ?? [];
  const primary = domains[0]?.trim();
  if (primary) return `https://${primary}`;
  const dev = process.env["REPLIT_DEV_DOMAIN"];
  if (dev) return `https://${dev}`;
  return "";
}

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

void seedIfEmpty()
  .then(() => startPriceEngine())
  .then(() => {
    const base = publicBaseUrl();
    if (base) {
      return registerTelegramWebhook(base).catch((err) =>
        logger.warn({ err }, "Telegram webhook registration failed"),
      );
    }
    return undefined;
  })
  .catch((err) => logger.error({ err }, "Startup tasks failed"));

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
