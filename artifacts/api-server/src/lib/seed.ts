import { getOrCreateSettings } from "./priceEngine";
import { ensureAdminUser } from "./auth";

export async function seedIfEmpty(): Promise<void> {
  await getOrCreateSettings();
  await ensureAdminUser();
}
