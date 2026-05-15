import { setBaseUrl } from "@workspace/api-client-react";

const domain = process.env.EXPO_PUBLIC_DOMAIN;
if (domain) {
  setBaseUrl(`https://${domain}`);
} else {
  // Fall back to relative paths on web preview
  setBaseUrl(null);
}
