// DinarX brand palette — mirrors the web artifact (electric azure on deep navy).
// The mobile app is dark-only to match the web identity, so we ship the dark
// tokens under `light` (the default palette key used by the scaffold).

const palette = {
  text: "#F8FAFC",
  tint: "#0EA5E9",

  background: "#06090E",
  foreground: "#F8FAFC",

  card: "#0B131F",
  cardForeground: "#F8FAFC",

  primary: "#0EA5E9",
  primaryForeground: "#06090E",

  secondary: "#111827",
  secondaryForeground: "#F8FAFC",

  muted: "#111827",
  mutedForeground: "#94A3B8",

  accent: "#0EA5E9",
  accentForeground: "#06090E",

  destructive: "#EF4444",
  destructiveForeground: "#F8FAFC",

  success: "#10B981",
  warning: "#F59E0B",

  border: "#1F2937",
  input: "#1F2937",
};

const colors = {
  light: palette,
  radius: 12,
};

export default colors;
