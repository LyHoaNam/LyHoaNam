export type Profile = {
  name: string;
  role: string;
  summary: string;
  location: string;
  shortLocation: string;
  email: string;
  phone: string;
  linkedin: string;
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
export type Experience = {
  id: string;
  project: string;
  period: string;
  role: string;
  highlights: string[];
};

export const profile: Profile = {
  name: "Ly Hoa Nam",
  role: "Senior Frontend Engineer",
  summary:
    "Senior Frontend Engineer with 6+ years of experience building and scaling production applications with React, Next.js, Vue, and Nuxt. Focused on frontend architecture, performance, and maintainable UI systems. An experienced team lead, mentor, and reviewer who helps teams deliver reliably.",
  location: "Ho Chi Minh City, Vietnam",
  shortLocation: "TP. HCM",
  email: "lyhoanam@gmail.com",
  phone: "0338463252",
  linkedin: "https://www.linkedin.com/in/nam-ly-587130208/",
  cvUrl: "/cv.pdf",
};

export const skillGroups: SkillGroup[] = [
  { id: "frameworks", category: "Frameworks", items: ["React", "Next.js", "Vue", "Nuxt", "Preact", "TanStack Router / TanStack Start", "React Router"] },
  { id: "languages", category: "Languages", items: ["TypeScript", "JavaScript", "HTML", "SCSS", "SQL", "Go (intermediate)"] },
  { id: "ui-design", category: "UI & Design Systems", items: ["Tailwind CSS", "Ant Design", "shadcn/ui", "Storybook", "Ladle"] },
  { id: "state-data", category: "State & Data", items: ["TanStack Query", "Redux Toolkit", "Zustand", "Jotai", "Pinia"] },
  { id: "testing", category: "Testing & Quality", items: ["Playwright", "Vitest", "Jest"] },
  { id: "build", category: "Build Tooling & Bundlers", items: ["Vite", "Webpack", "Rollup"] },
  { id: "quality", category: "Code Quality & Standards", items: ["ESLint", "Biome", "Prettier", "Architecture standards", "Code review guidelines"] },
  { id: "performance", category: "Performance", items: ["Lighthouse", "Chrome DevTools profiling", "Bundle analysis"] },
  { id: "tools", category: "Developer Tools", items: ["Git", "VS Code", "Copilot", "Cline", "n8n", "Figma", "Adobe Illustrator"] },
];

export const technologies: HighlightedTechnology[] = [
  { id: "typescript", name: "TypeScript", accessibleLabel: "Explore TypeScript in Languages", brandColor: "#3178c6", skillGroupId: "languages", responsivePriority: 1 },
  { id: "react", name: "React", accessibleLabel: "Explore React in Frameworks", brandColor: "#61dafb", skillGroupId: "frameworks", responsivePriority: 2 },
  { id: "next", name: "Next.js", accessibleLabel: "Explore Next.js in Frameworks", brandColor: "#202532", skillGroupId: "frameworks", responsivePriority: 3 },
  { id: "vue", name: "Vue", accessibleLabel: "Explore Vue in Frameworks", brandColor: "#42b883", skillGroupId: "frameworks", responsivePriority: 4 },
  { id: "nuxt", name: "Nuxt", accessibleLabel: "Explore Nuxt in Frameworks", brandColor: "#00dc82", skillGroupId: "frameworks", responsivePriority: 5 },
  { id: "tailwind", name: "Tailwind CSS", accessibleLabel: "Explore Tailwind CSS in UI and Design Systems", brandColor: "#38bdf8", skillGroupId: "ui-design", responsivePriority: 6 },
  { id: "vite", name: "Vite", accessibleLabel: "Explore Vite in Build Tooling and Bundlers", brandColor: "#8b5cf6", skillGroupId: "build", responsivePriority: 7 },
];

export const speechMessages = [
  "Hi, I'm Nam! 👋",
  "I build vibrant web experiences with every tech stack I touch.",
  "Touch the computer icon to see my tech stack. 💻",
  "Scroll down to see more about me. 🖱️",
  "Thanks for visiting my portfolio!",
  "Thanks for still being here! I hope you enjoy exploring my work.",
];

// Headline copy drawn from team strengths and project experience.
export const heroHeadlines = [
  "builds tools that simplify work",
  "shapes frontend architecture for teams",
  "delivers projects from idea to launch",
  "helps engineers grow with confidence",
  "brings teams together to solve problems",
  "creates reusable frontend foundations",
];

export const strengths = [
  "Own frontend architecture, standards, estimation, scope breakdown, and delivery.",
  "Mentor engineers through onboarding, pairing, coaching, review, and monthly workshops.",
  "Collaborate across teams and with Japanese engineers to clarify requirements and support predictable releases.",
  "Create engineering documentation, reusable patterns, runbooks, and learning resources.",
];

export const experiences: Experience[] = [
  {
    "id": "platform",
    "project": "Internal tools & frontend enablement",
    "period": "2022 — present",
    "role": "Problem discovery through implementation",
    "highlights": [
      "Built a Chrome extension from scratch to upload image and video attachments to S3 instead of local Backlog storage.",
      "Delivered a Jira-to-Backlog migration extension with automatic translation, reducing manual rewriting.",
      "Owned the company new-tab extension from discovery to delivery, bringing announcements, news, and internal tools into one place.",
      "Defined and rolled out Copilot instruction standards to improve consistency and reduce rework.",
      "Built a searchable frontend knowledge library covering reusable patterns, runbooks, and common pitfalls.",
      "Contributed to Teq-superlate, an npm scaffolder for React, Vue, Next.js, and Nuxt with a standard project structure and quality gates."
    ]
  },
  {
    "id": "cms",
    "project": "Vite + React CMS & collaboration with Japan",
    "period": "October 2024 — present",
    "role": "Senior Developer / Frontend Team Leader",
    "highlights": [
      "Helped establish a cross-border delivery model as one of the first engineers working directly with the Japan team.",
      "Worked in a 2–3 person squad to clarify ambiguous user stories and deliver fintech/CIC features on a weekly release cadence.",
      "Resolved a longstanding scrolling and UX architecture issue, improving the experience and reducing technical debt."
    ]
  },
  {
    "id": "nuxt",
    "project": "Vue & Nuxt application",
    "period": "March — October 2024",
    "role": "Senior Developer / Frontend Team Leader",
    "highlights": [
      "Coached three engineers new to Vue and Nuxt to production readiness through pairing, structured learning plans, and code review.",
      "Established the Nuxt architecture, conventions, and reusable modules, and introduced Storybook for component development.",
      "Delivered SSO login and integration, reducing authentication-related support issues.",
      "Standardized Atomic Design and API patterns, including shared hooks and Nuxt useFetch for server- and client-side rendering.",
      "Added deployment notifications and release tooling to improve visibility and reduce coordination overhead."
    ]
  },
  {
    "id": "next",
    "project": "Next.js application at scale",
    "period": "October 2021 — September 2024",
    "role": "Senior Developer / Frontend Team Leader",
    "highlights": [
      "Led seven engineers delivering a responsive application spanning more than 100 pages.",
      "Created shared layouts, reusable components, and guidelines for a consistent experience from mobile to desktop.",
      "Built a custom NextAuth-based authentication solution enabling a single login across multiple sites.",
      "Improved the reported performance score from approximately 50 to 80 through targeted optimization."
    ]
  },
  {
    "id": "microfrontend",
    "project": "React micro-frontend platform",
    "period": "April — December 2024",
    "role": "Junior Developer",
    "highlights": [
      "Contributed to the design and implementation of a Webpack-based micro-frontend architecture, enabling independently deployable modules.",
      "Owned the Social Feed feature in a simulated Forex trading application from requirements through rollout."
    ]
  },
  {
    "id": "marketing",
    "project": "Marketing landing pages",
    "period": "2024 — 2026",
    "role": "Progressed from Fresher to Senior Developer",
    "highlights": [
      "Built high-performance campaign landing pages with creative, interactive animations.",
      "Improved animation smoothness and loading performance with lazy loading and code splitting.",
      "Prepared pages for SEO and accessibility with semantic HTML, metadata, and performance best practices."
    ]
  }
];
