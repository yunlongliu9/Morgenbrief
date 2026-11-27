import { createHttpApp } from "../backend/http-app.js";
import type { AssetFile } from "../backend/web-assets.js";

export function createSitesWorker(assets: Readonly<Record<AssetFile, string>>) {
  const handleRequest = createHttpApp(async file => Uint8Array.from(atob(assets[file]), character => character.charCodeAt(0)));
  return {
    fetch(request: Request) {
      return handleRequest(request.method, new URL(request.url));
    }
  };
}
