export const CATEGORIES = ["research", "tools", "notebook", "dev", "hardware"] as const;
export const STATUSES = ["idea", "planned", "learning", "active", "paused", "done"] as const;
export const WIDGETS = ["msi", "nmr", "isotopes", "nodegraph", "terminal", "latex", "xrf"] as const;
export const ARTS = ["multiplet", "isotopes", "raster", "xray"] as const;
export const LINK_KINDS = ["code", "demo", "web", "paper", "data", "video", "docs"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Status = (typeof STATUSES)[number];
export type WidgetId = (typeof WIDGETS)[number];
export type Art = (typeof ARTS)[number];
export type LinkKind = (typeof LINK_KINDS)[number];
