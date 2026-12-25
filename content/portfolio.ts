import type { TechId } from "./tech";

export type Profile = {
  name: string;
  role: string;
  promise: string;
  summary: string;
  location: string;
  shortLocation: string;
  email: string;
  phone: string;
  phoneDisplay: string;
  linkedin: string;
  github: string;
  behance: string;
  cvUrl: string;
};

export type SkillGroup = { id: string; category: string; items: string[] };
export type HighlightedTechnology = {
  id: string;
  name: string;
  accessibleLabel: string;
  brandColor: string;
  skillGroupId: string;
  responsivePriority: number;
};
// `start` and `end` are months ("2024-10"); without `end` the work is ongoing.
// `roughStart` and `roughEnd`: the exact month is not known, so the chart draws that end as approximate.
// Without `chart` there is no month at all, and the work is only in the list.
export type DatedWork = {
  id: string;
  project: string;
  period: string;
  role?: string;
  chart?: { label: string; start: string; end?: string; roughStart?: boolean; roughEnd?: boolean };
  lead?: string;
  highlights?: string[];
  summary?: string;
  tech?: TechId[]; // most telling first
};

export const profile: Profile = {
  name: "Ly Hoa Nam",
  role: "Senior Engineer · Full-stack & AI",
  promise: "Full-stack engineer who builds with AI and answers for the result.",
  summary:
    "I work on the backend of a very large financial system, have built AI harnesses and assistants, and talk with customers every day.",
  location: "Ho Chi Minh City, Vietnam",
  shortLocation: "Ho Chi Minh City",
  email: "lyhoanam@gmail.com",
  phone: "+84338463252",
  phoneDisplay: "+84 338 463 252",
  linkedin: "https://www.linkedin.com/in/nam-ly-587130208/",
  github: "https://github.com/LyHoaNam",
  behance: "https://www.behance.net/lyhoanam0321",
  cvUrl: "/cv.pdf",
};

// The two rows in the hero, AI first.
export const heroSkills = [
  { title: "AI engineering", items: ["LLM evals", "Model routing", "MCP", "Prompt engineering"] },
  { title: "Full-stack", items: ["TypeScript", "React", "Next.js", "Vue", "Go", "SQL"] },
];

export const skillGroups: SkillGroup[] = [
  { id: "ai", category: "AI engineering", items: ["LLM evals", "Model routing", "MCP", "Context engineering", "Prompt engineering", "Multi-agent workflows", "Human-in-the-loop review", "AI harnesses", "AI assistants"] },
  { id: "ai-tools", category: "AI tools & automation", items: ["Claude", "ChatGPT / Codex", "Copilot", "Cline", "n8n"] },
  { id: "backend", category: "Backend & data", items: ["Go", "SQL"] },
  { id: "frameworks", category: "Frameworks", items: ["React", "Next.js", "Vue", "Nuxt", "Preact", "TanStack Router / TanStack Start", "React Router"] },
  { id: "languages", category: "Languages", items: ["TypeScript", "JavaScript", "HTML", "SCSS"] },
  { id: "ui-design", category: "UI & Design Systems", items: ["Tailwind CSS", "Ant Design", "shadcn/ui", "Storybook", "Ladle"] },
  { id: "state-data", category: "Client state & data fetching", items: ["TanStack Query", "Redux Toolkit", "Zustand", "Jotai", "Pinia"] },
  { id: "testing", category: "Testing", items: ["Playwright", "Vitest", "Jest"] },
  { id: "build", category: "Build Tooling & Bundlers", items: ["Vite", "Webpack", "Rollup"] },
  { id: "quality", category: "Code Quality & Standards", items: ["ESLint", "Biome", "Prettier", "Architecture standards", "Code review guidelines", "Security reviews"] },
  { id: "performance", category: "Performance", items: ["Lighthouse", "Chrome DevTools profiling", "Bundle analysis"] },
  { id: "tools", category: "Developer Tools", items: ["Git", "VS Code", "Figma", "Adobe Illustrator"] },
];

// Short version shown on the page. Each row opens the drawer at `opens`.
export const skillAreas = [
  { opens: "ai", title: "AI engineering", items: ["LLM evals", "Model routing", "MCP", "Prompt engineering", "Claude", "ChatGPT / Codex"] },
  { opens: "backend", title: "Backend & data", items: ["Go", "SQL"] },
  { opens: "frameworks", title: "Frontend", items: ["TypeScript", "React", "Next.js", "Vue", "Nuxt", "Tailwind CSS"] },
  { opens: "testing", title: "Quality & delivery", items: ["Playwright", "Vitest", "Security reviews", "Code review guidelines", "Git"] },
];

// Logos around the hero screen, starting at the top and going left. Frontend sits between AI and backend.
export const technologies: HighlightedTechnology[] = [
  { id: "claude", name: "Claude", accessibleLabel: "Explore Claude in AI tools and automation", brandColor: "#D97757", skillGroupId: "ai-tools", responsivePriority: 1 },
  { id: "typescript", name: "TypeScript", accessibleLabel: "Explore TypeScript in Languages", brandColor: "#3178c6", skillGroupId: "languages", responsivePriority: 3 },
  { id: "go", name: "Go", accessibleLabel: "Explore Go in Backend and data", brandColor: "#00add8", skillGroupId: "backend", responsivePriority: 2 },
  { id: "next", name: "Next.js", accessibleLabel: "Explore Next.js in Frameworks", brandColor: "#202532", skillGroupId: "frameworks", responsivePriority: 5 },
  { id: "n8n", name: "n8n", accessibleLabel: "Explore n8n in AI tools and automation", brandColor: "#ea4b71", skillGroupId: "ai-tools", responsivePriority: 6 },
  { id: "vue", name: "Vue", accessibleLabel: "Explore Vue in Frameworks", brandColor: "#42b883", skillGroupId: "frameworks", responsivePriority: 8 },
  { id: "sql", name: "SQL", accessibleLabel: "Explore SQL in Backend and data", brandColor: "#d9822b", skillGroupId: "backend", responsivePriority: 7 },
  { id: "react", name: "React", accessibleLabel: "Explore React in Frameworks", brandColor: "#61dafb", skillGroupId: "frameworks", responsivePriority: 4 },
];

export const aiStatement = {
  before: "I have built",
  key: "AI harnesses and assistants",
  after: ", and evaluated whether an AI agent was ready for real work.",
};

export const aiWork = [
  {
    id: "qc-agent",
    title: "QC agent evaluation",
    body: "I took part in creating a QC agent and was mainly responsible for evaluating it, using human judgement, QC metrics and evals. It scored over 80%, clearing the 80% bar for a supporting role. It is now on trial in a real project with human reviewers, with the aim of saving people time.",
  },
  {
    id: "mcp",
    title: "MCP tools and app UI",
    body: "I create MCP tools that connect my company's internal tools to the AI agents employees use, such as Claude, ChatGPT and Hermes. I also build app UI for MCP.",
  },
  {
    id: "routing",
    title: "Budget-aware model routing",
    body: "I built a personal assistant that routes work between AI models to fit a budget.",
  },
];

export const agentTeam = {
  title: "I directed a team of AI agents to rebuild this site",
  intro: "I set the goals. A lead agent orchestrated specialised agents, each with its own role, context and criteria. Agents agreeing with each other is not proof, so the work was checked at four gates.",
  reviewers: [
    { role: "Recruiter", question: "Is there proof for each claim?" },
    { role: "Senior QC", question: "What is broken?" },
    { role: "Site owner", question: "Is it accurate and good enough?" },
  ],
  // The diagram repeats these numbers at the place where each gate stands.
  gates: [
    { title: "Criteria first", body: "Targets are written down first: for the animation, no layout jumps and no accessibility errors in an automated scan." },
    { title: "Proof for claims", body: "Claims come from my CV or my own answers. Unknowns become questions to me." },
    { title: "Independent QC", body: "A separate QC agent tests the builders' work in a real browser and compares it with an earlier build." },
    { title: "Human decision", body: "Agents recommend. On open questions, I decide." },
  ],
  catches: [
    {
      title: "A visible bug",
      found: "The QC agent saw the character's forearm come away from its sleeve while waving.",
      changed: "The wave was rebuilt, then checked again.",
    },
    {
      title: "A claim that was not true",
      found: "The agent playing the site owner blocked an animation that suggested I had answered questions I had not.",
      changed: "An open question now stays with me until I answer it.",
    },
    {
      title: "A recommendation I overruled",
      found: "The designer agent recommended smaller eyes for the character. I chose the larger ones.",
      changed: "The agents wrote design rules to make my choice work.",
    },
  ],
};

// Newest first, by start date.
export const datedWork: DatedWork[] = [
  {
    id: "backend",
    project: "Backend development in Go",
    period: "Mid-2026 — present",
    chart: { label: "Backend", start: "2026-06", roughStart: true },
    lead: "Working in backend roles on a very large financial system.",
    tech: ["go", "postgres", "grpc", "openapi", "aws", "docker", "actions", "github"],
  },
  {
    id: "security",
    project: "Security reviews of older products",
    period: "2026",
    summary: "Deeply involved in reviewing and strengthening the security of older products, in response to recent large attacks.",
  },
  {
    id: "ai-cms",
    project: "A product CMS built entirely with AI",
    period: "Around March — May 2026",
    role: "Source base and context management",
    chart: { label: "AI CMS", start: "2026-03", end: "2026-05", roughStart: true, roughEnd: true },
    lead: "Took requirements directly from the PO and the bridge engineer, then built the whole product with AI, ahead of schedule.",
    highlights: [
      "Set up a solid source base for the AI to build on.",
      "Managed the AI's context, using information from the team and the PO.",
      "Code went through linting, formatting, tests and Copilot review before my own final review.",
    ],
    tech: ["claude", "copilot", "react", "typescript", "vite", "antd", "tanstack", "eslint", "prettier", "vitest", "github"],
  },
  {
    id: "cms",
    project: "Vite + React CMS & collaboration with Japan",
    period: "October 2024 — present",
    role: "Senior Developer / Frontend Team Leader",
    chart: { label: "CMS, Japan", start: "2024-10" },
    lead: "Helped establish a cross-border delivery model as one of the first engineers working directly with the Japan team.",
    highlights: [
      "Worked in a 2–3 person squad to clarify ambiguous user stories and deliver fintech/CIC features on a weekly release cadence.",
      "Resolved a longstanding scrolling and UX architecture issue, improving the experience and reducing technical debt.",
    ],
    tech: ["go", "react", "typescript", "vite", "postgres", "mysql", "antd", "redux", "tanstack", "router", "tailwind", "next", "nuxt", "vue", "grpc", "swagger", "playwright", "aws", "terraform", "docker", "actions", "pnpm", "sass", "biome"],
  },
  {
    id: "platform",
    project: "Internal tools & frontend enablement",
    period: "2022 — present",
    role: "Problem discovery through implementation",
    chart: { label: "Internal tools", start: "2022-01", roughStart: true },
    lead: "Owned the company new-tab extension from discovery to delivery, bringing announcements, news, and internal tools into one place.",
    highlights: [
      "Built Chrome extensions that upload image and video attachments to S3, and migrate Jira to Backlog with automatic translation.",
      "Defined and rolled out Copilot instruction standards to improve consistency and reduce rework.",
      "Built a searchable frontend knowledge library, and contributed to Teq-superlate, an npm scaffolder with quality gates.",
    ],
    tech: ["chrome", "copilot", "jira", "aws", "npm", "react", "vue", "next", "nuxt", "biome", "eslint", "github"],
  },
  {
    id: "nuxt",
    project: "Vue & Nuxt application",
    period: "March — October 2024",
    role: "Senior Developer / Frontend Team Leader",
    chart: { label: "Nuxt", start: "2024-03", end: "2024-10" },
    summary: "Set up the Nuxt architecture, conventions and reusable modules, introduced Storybook, and delivered SSO login.",
    tech: ["nuxt", "vue", "typescript", "pinia", "tailwind", "sass", "storybook"],
  },
  {
    id: "next",
    project: "Next.js application at scale",
    period: "October 2021 — September 2024",
    role: "Senior Developer / Frontend Team Leader",
    chart: { label: "Next.js", start: "2021-10", end: "2024-09" },
    lead: "Led seven engineers delivering a responsive application spanning more than 100 pages.",
    highlights: [
      "Built a custom NextAuth-based authentication solution enabling a single login across multiple sites.",
      "Improved the performance score from about 50 to 80 through code splitting, image optimization, caching and render profiling.",
    ],
    tech: ["next", "react", "typescript", "redux", "antd", "tailwind", "sass", "jest", "eslint", "prettier", "lighthouse"],
  },
];

// No dates or levels on purpose: the CV contradicts itself there and the owner has to confirm them.
export const undatedWork = [
  {
    id: "microfrontend",
    project: "React micro-frontend platform",
    summary: "Contributed to a Webpack-based micro-frontend architecture with independently deployable modules, and owned the Social Feed feature of a simulated Forex trading application.",
  },
  {
    id: "marketing",
    project: "Marketing landing pages",
    summary: "Built campaign landing pages with interactive animations, using lazy loading and code splitting for speed and semantic HTML for SEO and accessibility.",
  },
];

export const education = {
  school: "University of Information Technology (UIT), VNU-HCM",
  major: "Information Systems",
  period: "2015–2019",
};

export const peopleSkills = [
  {
    id: "customers",
    title: "Customers, every day",
    body: "I talk with customers daily and clarify what they need before we build.",
  },
  {
    id: "trust",
    title: "Earning trust across teams",
    body: "I was one of the first engineers to work directly with our Japan team, and I helped set up how we deliver together. I am used to persuading partner teams and proving what we can do.",
  },
  {
    id: "growth",
    title: "Growing engineers",
    body: "I led a team of seven, and coached three engineers new to Vue and Nuxt until they were production-ready.",
  },
];
