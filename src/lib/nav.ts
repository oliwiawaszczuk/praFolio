import type { IconName } from "../ui/icons";
import type { Category } from "./model";
import type { SectionKey } from "./site";

export type NavItem = { key: SectionKey | "home"; path: string; icon: IconName; group: "science" | "engineering" | "me" | null; category?: Category;
  /** Page exists but is reached from another page, not from the menu. */
  menu?: false;
};

export const NAV: NavItem[] = [
  { key: "home", path: "", icon: "home", group: null },
  { key: "research", path: "research", icon: "flask", group: "science", category: "research" },
  { key: "tools", path: "tools", icon: "tool", group: "science", category: "tools" },
  { key: "notebook", path: "notebook", icon: "book", group: "science", category: "notebook" },
  { key: "dev", path: "software", icon: "code", group: "engineering", category: "dev" },
  { key: "hardware", path: "hardware", icon: "chip", group: "engineering", category: "hardware" },
  { key: "log", path: "log", icon: "timeline", group: "me", menu: false },
  { key: "about", path: "about", icon: "user", group: "me" },
];

// Mobile bottom bar shows these; the rest go to the "More" sheet.
export const TABBAR: NavItem["key"][] = ["home", "research", "tools", "notebook"];

export const MENU = NAV.filter((n) => n.menu !== false);

export const sectionOf = (c: Category) => NAV.find((n) => n.category === c)!;
