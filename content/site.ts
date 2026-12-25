const configured = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);

// Undefined until a real domain is configured, so no canonical or sitemap URL can point at localhost.
export const siteUrl = configured ? configured.replace(/\/+$/, "") : undefined;
export const metadataBase = new URL(siteUrl ?? "http://localhost:3000");

export const siteTitle = "Ly Hoa Nam — Senior Engineer · Full-stack & AI";
export const siteDescription =
  "Full-stack engineer in Ho Chi Minh City with 7+ years in IT. Works on the backend of a very large financial system and builds AI assistants and MCP tools.";
