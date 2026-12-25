import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const HEAD = '<title>MSO: Interactive sample workspace</title>\n'
  + '<meta name="description" content="Explore the MSO interface using synthetic sample data. This public demo is not connected to your machine or a live host." />\n'
  + '<meta property="og:title" content="MSO: Interactive sample workspace" />\n'
  + '<meta property="og:description" content="Explore MSO with synthetic sample data, not a live host." />\n';
const NOSCRIPT = '<noscript><main><h1>MSO interactive sample workspace</h1><p>This public demo uses synthetic sample data and requires JavaScript. It is not connected to your machine or a live host.</p><p><a href="https://manef.dev/mso/install">Learn how to install MSO</a></p></main></noscript>';

/** Only touch the emitted public demo fallback, never an installed build. */
export function publicDemoEntryMetadata(html, mode) {
  if (mode !== "demo") return html;
  const headEnd = html.indexOf("</head>");
  const bodyEnd = html.lastIndexOf("</body>");
  if (headEnd < 0 || bodyEnd < headEnd) throw new Error("Missing public demo HTML boundaries");
  const head = html.slice(0, headEnd);
  const robots = head.match(/<meta\b[^>]*\bname=["']robots["'][^>]*>/gi) ?? [];
  if (robots.length !== 1 || !/\bnoindex\b/i.test(robots[0]) || !/\bnofollow\b/i.test(robots[0])) {
    throw new Error("Public demo must retain noindex, nofollow");
  }
  if (head.includes(HEAD) && html.slice(headEnd, bodyEnd).includes(NOSCRIPT)) {
    if (head.split(HEAD).length !== 2 || html.split(NOSCRIPT).length !== 2) throw new Error("Duplicate public demo metadata");
    return html;
  }
  if (/<title\b|<meta\b[^>]*\b(?:name|property)=["'](?:description|og:title|og:description)["']/i.test(head)
    || /<noscript\b/i.test(html)) {
    throw new Error("Public demo already has metadata or fallback content; review before replacing it");
  }
  return html.slice(0, headEnd) + HEAD + html.slice(headEnd, bodyEnd) + NOSCRIPT + html.slice(bodyEnd);
}

export function writePublicDemoEntryMetadata(buildDir, mode) {
  if (mode !== "demo") return;
  const file = path.join(buildDir, "index.html");
  const before = readFileSync(file, "utf8");
  const after = publicDemoEntryMetadata(before, mode);
  if (after !== before) writeFileSync(file, after, "utf8");
}
