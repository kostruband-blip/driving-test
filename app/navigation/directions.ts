import {
  ArrowLeftRight,
  ArrowUpFromLine,
  BookOpen,
  CircleAlert,
  CornerUpLeft,
  Gauge,
  GitFork,
  type LucideIcon,
  SeparatorVertical,
  ShieldCheck,
  Signpost,
  SquareParking,
  Users,
  Waypoints,
} from "lucide-react";

import { slugOf } from "@/domain/content/common";
import type { Direction } from "@/domain/content/schema";

/** Icon keys used in content/<jurisdiction>/directions.json. */
const ICONS: Record<string, LucideIcon> = {
  book: BookOpen,
  signpost: Signpost,
  markings: SeparatorVertical,
  intersection: GitFork,
  priority: ArrowUpFromLine,
  manoeuvre: CornerUpLeft,
  overtaking: ArrowLeftRight,
  parking: SquareParking,
  speed: Gauge,
  shield: ShieldCheck,
  passengers: Users,
  special: CircleAlert,
};

export const directionIcon = (direction: Direction): LucideIcon => ICONS[direction.icon] ?? Waypoints;

/** Directions with their own section open it; the others list their topics. */
export const directionSection = (direction: Direction) =>
  direction.section ? (`learn/${direction.section}` as const) : (`learn/directions/${slugOf(direction.id)}` as const);
