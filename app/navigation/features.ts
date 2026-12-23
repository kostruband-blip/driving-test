import {
  ArrowLeftRight,
  BookOpen,
  BookOpenCheck,
  Bookmark,
  ChartColumn,
  CircleUser,
  ClipboardCheck,
  Flame,
  GitFork,
  History,
  Layers,
  ListChecks,
  type LucideIcon,
  Map,
  MoveUpRight,
  RotateCcw,
  Route,
  Scale,
  Settings,
  Shuffle,
  Signpost,
  SlidersHorizontal,
  SquareParking,
  Star,
  Target,
  Timer,
  TriangleAlert,
  Waypoints,
} from "lucide-react";

import type { Availability } from "~/components/ui/Badge";
import type { Messages } from "~/i18n/index";
import type { ContextSection, GlobalSection } from "./paths";

export type FeatureId = keyof Messages["features"];
export type FeatureGroup = keyof Messages["tools"]["groups"];

export type Feature = {
  id: FeatureId;
  group: FeatureGroup;
  status: Availability;
  icon: LucideIcon;
  /** Anchor on the target page, when the page lists several modes. */
  anchor?: FeatureId;
} & ({ global?: false; section: ContextSection } | { global: true; section: GlobalSection });

export const FEATURE_GROUPS: readonly FeatureGroup[] = ["learning", "practice", "exam", "visual", "account"];

/** Every capability of the product with its honest status. */
export const FEATURES: readonly Feature[] = [
  { id: "rules", group: "learning", status: "ready", icon: Scale, section: "learn/rules" },
  { id: "lessons", group: "learning", status: "preparing", icon: BookOpen, section: "learn/topics" },
  { id: "cards", group: "learning", status: "ready", icon: Layers, section: "learn/cards" },
  { id: "signs", group: "learning", status: "preparing", icon: Signpost, section: "learn/signs" },
  { id: "markings", group: "learning", status: "preparing", icon: ArrowLeftRight, section: "learn/markings" },
  { id: "illustrated", group: "learning", status: "planned", icon: Map, section: "scenarios" },

  { id: "custom", group: "practice", status: "ready", icon: SlidersHorizontal, section: "practice/training" },
  { id: "random", group: "practice", status: "ready", icon: Shuffle, section: "practice", anchor: "random" },
  { id: "byTopic", group: "practice", status: "ready", icon: ListChecks, section: "practice/topics" },
  { id: "bySigns", group: "practice", status: "preparing", icon: Signpost, section: "practice", anchor: "bySigns" },
  { id: "hard", group: "practice", status: "ready", icon: Flame, section: "practice", anchor: "hard" },
  { id: "intensive", group: "practice", status: "ready", icon: Target, section: "practice", anchor: "intensive" },
  { id: "repeatErrors", group: "practice", status: "ready", icon: RotateCcw, section: "errors" },

  { id: "fullExam", group: "exam", status: "preparing", icon: ClipboardCheck, section: "exam" },
  { id: "categoryExam", group: "exam", status: "preparing", icon: BookOpenCheck, section: "exam" },
  { id: "timedExam", group: "exam", status: "ready", icon: Timer, section: "exam" },
  { id: "results", group: "exam", status: "ready", icon: ListChecks, section: "results" },
  { id: "examHistory", group: "exam", status: "ready", icon: History, section: "results" },

  { id: "intersections", group: "visual", status: "preparing", icon: GitFork, section: "scenarios", anchor: "intersections" },
  { id: "priorityCases", group: "visual", status: "preparing", icon: MoveUpRight, section: "scenarios", anchor: "priorityCases" },
  { id: "overtakingCases", group: "visual", status: "preparing", icon: Route, section: "scenarios", anchor: "overtakingCases" },
  { id: "hazards", group: "visual", status: "preparing", icon: TriangleAlert, section: "scenarios", anchor: "hazards" },
  { id: "diagrams", group: "visual", status: "preparing", icon: SquareParking, section: "scenarios", anchor: "diagrams" },
  { id: "walkthroughs", group: "visual", status: "preparing", icon: Waypoints, section: "scenarios", anchor: "walkthroughs" },

  { id: "myProfile", group: "account", status: "planned", icon: CircleUser, global: true, section: "profile" },
  { id: "myProgress", group: "account", status: "ready", icon: ChartColumn, section: "progress" },
  { id: "activity", group: "account", status: "ready", icon: History, section: "progress" },
  { id: "favorites", group: "account", status: "ready", icon: Star, section: "favorites" },
  { id: "savedQuestions", group: "account", status: "ready", icon: Bookmark, section: "favorites" },
  { id: "myMistakes", group: "account", status: "ready", icon: RotateCcw, section: "errors" },
  { id: "learningSettings", group: "account", status: "ready", icon: Settings, global: true, section: "settings" },
];

export const SCENARIO_KINDS = [
  "intersections",
  "priorityCases",
  "overtakingCases",
  "hazards",
  "diagrams",
  "walkthroughs",
] as const satisfies readonly FeatureId[];

export const PRACTICE_MODES = [
  "custom",
  "random",
  "byTopic",
  "bySigns",
  "hard",
  "intensive",
  "repeatErrors",
] as const satisfies readonly FeatureId[];

export const featureById = (id: FeatureId): Feature => {
  const feature = FEATURES.find((f) => f.id === id);
  if (!feature) throw new Error(`Unknown feature: ${id}`);
  return feature;
};
