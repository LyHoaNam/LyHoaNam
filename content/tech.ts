// `id` is a symbol in public/tech-icons.svg. `short` is for the small tiles beside the timeline.
// `tone` is the site colour closest to the brand's own. `wide` logos are words and get more width.
export type TechTone = "navy" | "red" | "orange" | "blue" | "mint";
type Tech = { name: string; short?: string; tone: TechTone; wide?: boolean };

export const tech = {
  actions: { name: "GitHub Actions", short: "Actions", tone: "blue" },
  antd: { name: "Ant Design", short: "Antd", tone: "red" },
  aws: { name: "AWS", tone: "orange", wide: true },
  biome: { name: "Biome", tone: "blue" },
  chrome: { name: "Chrome extensions", short: "Chrome", tone: "red" },
  claude: { name: "Claude", tone: "orange" },
  copilot: { name: "GitHub Copilot", short: "Copilot", tone: "navy" },
  docker: { name: "Docker", tone: "blue" },
  eslint: { name: "ESLint", tone: "navy" },
  github: { name: "GitHub", tone: "navy" },
  go: { name: "Go", tone: "blue", wide: true },
  grpc: { name: "gRPC", tone: "mint", wide: true },
  jest: { name: "Jest", tone: "red" },
  jira: { name: "Jira", tone: "blue" },
  lighthouse: { name: "Lighthouse", tone: "orange" },
  mysql: { name: "MySQL", tone: "orange", wide: true },
  next: { name: "Next.js", tone: "navy" },
  npm: { name: "npm", tone: "red" },
  nuxt: { name: "Nuxt", tone: "mint" },
  openapi: { name: "OpenAPI", tone: "mint" },
  pinia: { name: "Pinia", tone: "orange" },
  playwright: { name: "Playwright", tone: "mint" },
  pnpm: { name: "pnpm", tone: "orange" },
  postgres: { name: "PostgreSQL", short: "Postgres", tone: "navy" },
  prettier: { name: "Prettier", tone: "mint" },
  react: { name: "React", tone: "blue" },
  redux: { name: "Redux Toolkit", short: "Redux", tone: "red" },
  router: { name: "React Router", short: "Router", tone: "red" },
  sass: { name: "SCSS", tone: "red" },
  storybook: { name: "Storybook", tone: "red" },
  swagger: { name: "Swagger", tone: "mint" },
  tailwind: { name: "Tailwind CSS", short: "Tailwind", tone: "blue" },
  tanstack: { name: "TanStack", tone: "orange" },
  terraform: { name: "Terraform", tone: "navy" },
  typescript: { name: "TypeScript", tone: "blue" },
  vite: { name: "Vite", tone: "orange" },
  vitest: { name: "Vitest", tone: "mint" },
  vue: { name: "Vue", tone: "mint" },
} satisfies Record<string, Tech>;

export type TechId = keyof typeof tech;
export const techOf = (id: TechId): Tech => tech[id];
