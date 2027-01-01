#!/usr/bin/env node
/**
 * Nitro's Vercel preset emits Build Output API (`.vercel/output`). Git and
 * `--prebuilt` deploys serve that `config.json`, which does not automatically
 * inherit `vercel.json` headers. Copy the `vercel.json` header rules into
 * `config.json` as continue routes so every path, including static assets,
 * receives them.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const vercelJsonPath = resolve(root, "vercel.json");
const configPath = resolve(root, ".vercel/output/config.json");

if (!existsSync(configPath)) {
  console.warn("[security-headers] .vercel/output/config.json missing — skip");
  process.exit(0);
}

const vercelJson = JSON.parse(readFileSync(vercelJsonPath, "utf8"));
const headerRules = Array.isArray(vercelJson.headers) ? vercelJson.headers : [];
if (headerRules.length === 0) {
  throw new Error("vercel.json has no headers to apply");
}

function sourceToSrc(source) {
  if (source === "/(.*)" || source === "/:path*" || source === "/(.*)*") {
    return "/(.*)";
  }
  return source;
}

const injected = headerRules.map((rule) => {
  const headers = {};
  for (const header of rule.headers ?? []) {
    headers[header.key] = header.value;
  }
  return {
    src: sourceToSrc(rule.source ?? "/(.*)"),
    headers,
    continue: true,
  };
});

const config = JSON.parse(readFileSync(configPath, "utf8"));
const existing = Array.isArray(config.routes) ? config.routes : [];
const injectedSrc = new Set(injected.map((route) => route.src));
config.routes = [
  ...injected,
  ...existing.filter(
    (route) =>
      !(
        route &&
        route.continue === true &&
        injectedSrc.has(route.src) &&
        route.headers &&
        route.headers["Content-Security-Policy"]
      ),
  ),
];

writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
console.log(
  `[security-headers] applied ${injected.length} vercel.json header rule(s) to .vercel/output/config.json`,
);
