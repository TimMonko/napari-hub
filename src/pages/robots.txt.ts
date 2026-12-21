// Search engines may index everything, and here is the sitemap.
import type { APIRoute } from "astro";
import { href } from "../lib/paths";

export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL(href("sitemap-index.xml"), site);
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap.href}\n`);
};
