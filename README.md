<p align="center">
  <img src="docs/readme/banner.png" alt="Ly Hoa Nam, Senior Engineer, Full-stack and AI. A 3D cartoon of Nam works on a laptop, surrounded by technology logos." width="100%">
</p>

<p align="center">
  <a href="mailto:lyhoanam@gmail.com"><b>Email</b></a> &nbsp;·&nbsp;
  <a href="https://www.linkedin.com/in/nam-ly-587130208/"><b>LinkedIn</b></a> &nbsp;·&nbsp;
  <a href="https://www.behance.net/lyhoanam0321"><b>Behance</b></a> &nbsp;·&nbsp;
  <a href="public/cv.pdf"><b>CV</b></a>
</p>

## Hi, I'm Nam 👋

**I'm a full-stack engineer who builds with AI and answers for the result.** I have 7+ years in IT and live in Ho Chi Minh City, Vietnam.

- ⚙️ I work on the **backend of a very large financial system**, in Go.
- 🤖 I build **AI assistants and MCP tools**, and evaluate whether an AI agent is ready for real work.
- 🤝 I talk with **customers every day**, and was one of the first engineers to work directly with our **Japan team**.

## Building with AI

| | |
| --- | --- |
| **QC agent evaluation** | Mainly responsible for evaluating a QC agent, using human judgement, QC metrics and evals. It scored over 80%, clearing the bar for a supporting role, and is on trial in a real project with human reviewers. |
| **MCP tools and app UI** | Tools that connect my company's internal tools to the agents employees use, such as Claude, ChatGPT and Hermes. |
| **Budget-aware model routing** | A personal assistant that routes work between AI models to fit a budget. |
| **A product CMS built entirely with AI** | I set up the source base and managed the AI's context. The code passed linting, formatting, tests and Copilot review before my own final review. Ahead of schedule. |

## This repo: a portfolio rebuilt by a team of AI agents

I set the goals, a lead agent orchestrated specialised agents, and the work was checked at four gates. Agents agreeing with each other is not proof.

```mermaid
flowchart LR
  Goal([My goals]) --> G1{{1 · Criteria first}}
  G1 --> Lead[Lead agent]
  Lead --> Build[Specialised agents]
  Build --> G2{{2 · Proof for claims}}
  G2 --> G3{{3 · Independent QC}}
  G3 -- found a problem --> Lead
  G3 --> G4{{4 · I decide}}
  G4 --> Ship([Ship])
```

The gates caught real problems, such as a forearm that came away from its sleeve while waving, and an animation that suggested I had answered questions I had not.

**Under the hood:** Next.js, React and TypeScript, with a 3D character modelled in Blender and animated in three.js. It works in English and Vietnamese, and respects reduced-motion settings.

**Run it:** `npm install && npm run dev`. More in the [development notes](docs/development.md) and [how the character is made](art/character/README.md).

## Selected work

| When | What |
| --- | --- |
| Mid-2026 → now | **Go backend** roles on a very large financial system |
| 2026 | **Security reviews** of older products |
| Oct 2024 → now | **CMS with the Japan team** (Vite, React): fintech features on a weekly release cadence |
| 2022 → now | **Internal tools**: company new-tab extension, Chrome extensions, a frontend knowledge library, an npm scaffolder with quality gates |
| Mar → Oct 2024 | **Nuxt application**: architecture, conventions, Storybook and SSO login |
| Oct 2021 → Sep 2024 | **Next.js application** with 100+ pages: led seven engineers, and raised the performance score from about 50 to 80 |

## Toolbox

| | |
| --- | --- |
| **AI engineering** | LLM evals · Model routing · MCP · Prompt and context engineering · Claude · ChatGPT / Codex · n8n |
| **Backend & data** | Go · SQL |
| **Frontend** | TypeScript · React · Next.js · Vue · Nuxt · Tailwind CSS |
| **Quality & delivery** | Playwright · Vitest · Security reviews · Code review guidelines · Git |

## Let's work together

Looking for someone in full-stack, AI or a team-lead role? Tell me what you are building: **[lyhoanam@gmail.com](mailto:lyhoanam@gmail.com)**

<p align="center"><img src="public/icons/icon-192.png" alt="" width="64"></p>
