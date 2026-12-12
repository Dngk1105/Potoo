// Copies MediaPipe's runtime out of node_modules into public/, so that phones get its 15 MB from us
// and not from a slow CDN. Runs after `npm ci` and before `next dev` and `next build`.
import { cpSync, existsSync, readFileSync } from "node:fs";

const PACKAGE = "node_modules/@mediapipe/tasks-vision";
const { version } = JSON.parse(readFileSync(`${PACKAGE}/package.json`, "utf8"));
const expected = `const WASM_URL = "/vision/${version}";`;
if (!readFileSync("core/vision/index.ts", "utf8").includes(expected))
  throw new Error(`core/vision/index.ts must say: ${expected}`);

const target = `public/vision/${version}`;
if (!existsSync(target)) cpSync(`${PACKAGE}/wasm`, target, { recursive: true });
