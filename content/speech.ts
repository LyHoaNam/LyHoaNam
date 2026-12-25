export const speechMessages = [
  "Hi, I'm Nam. 👋",
  "I build AI assistants and MCP tools.",
  "I work with customers every day.",
  "Scroll down to see my work.",
];

// The floating character's line for the section being read, in page order (ids in components/sections.tsx).
export const sectionIds = ["ai", "work", "skills", "people", "contact"] as const;
export const sectionLines: readonly string[] = [
  "This is how I build with AI.",
  "Some things I shipped.",
  "Tap an area for the full list.",
  "I like working with people too.",
  "Say hi, I reply fast!",
];
