import type { CapacitorConfig } from "@capacitor/cli";

/** Three fields and no more. A `server` block would point the WebView at a dev machine instead of the
    bundled `dist/`, which is the one thing that makes this app stop working offline. */
const config: CapacitorConfig = {
  appId: "com.duzng.tempinum",
  appName: "Tempinum",
  webDir: "dist",
};

export default config;
