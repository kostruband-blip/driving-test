import { ARMS, type Arm, type JunctionScene, type Vehicle } from "../content/junction.ts";

export type Turn = "straight" | "right" | "left";
export type Point = readonly [x: number, y: number];

/** The scheme is a square of 400 units; roads are 120 wide and meet in its middle. */
export const SIZE = 400;
export const HALF_ROAD = 60;
export const RING = { outer: 104, inner: 46, lane: 75 } as const;
const MIDDLE = SIZE / 2;
const EDGE = MIDDLE + HALF_ROAD;
/** The place of a vehicle that waits before the junction. */
const WAIT = EDGE + 34;
const AWAY = SIZE + 60;

/** Traffic keeps to the right. Seen from an arm the next one clockwise is on the left. */
const armAt = (arm: Arm, quarters: number): Arm => ARMS[(ARMS.indexOf(arm) + quarters + 4) % 4]!;
export const onTheRight = (arm: Arm): Arm => armAt(arm, -1);
const opposite = (arm: Arm): Arm => armAt(arm, 2);

export function turnOf({ from, to }: Pick<Vehicle, "from" | "to">): Turn {
  return to === opposite(from) ? "straight" : to === onTheRight(from) ? "right" : "left";
}

/** Everything is drawn as if one came from the south and then turned around the middle. */
export function rotate([x, y]: Point, arm: Arm): Point {
  const [dx, dy] = [x - MIDDLE, y - MIDDLE];
  switch (arm) {
    case "south": return [x, y];
    case "west": return [MIDDLE - dy, MIDDLE + dx];
    case "north": return [MIDDLE - dx, MIDDLE - dy];
    case "east": return [MIDDLE + dy, MIDDLE - dx];
  }
}

/** Distance of the lane from the middle of the road; the tram runs in the middle, cars then keep to the side. */
export function laneOf(scene: Pick<JunctionScene, "vehicles">, kind: Vehicle["kind"]): number {
  if (!scene.vehicles.some((vehicle) => vehicle.kind === "tram")) return 30;
  return kind === "tram" ? 15 : 44;
}

const curve = (a: Point, control: Point, b: Point): Point[] => Array.from({ length: 25 }, (_, step) => {
  const t = step / 24;
  const at = (i: 0 | 1) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * control[i] + t ** 2 * b[i];
  return [at(0), at(1)] as const;
});

/** The way of a vehicle as a line of points, from its waiting place to beyond the edge of the scheme. */
export function pathOf(scene: JunctionScene, vehicle: Vehicle): Point[] {
  const lane = laneOf(scene, vehicle.kind);
  const [right, left] = [MIDDLE + lane, MIDDLE - lane];
  const turn = turnOf(vehicle);
  let points: Point[];
  if (scene.layout === "roundabout") {
    const quarters = turn === "right" ? 1 : turn === "straight" ? 2 : 3;
    // Angles run against the clock from the south, the way the traffic goes round.
    const on = (angle: number): Point => [MIDDLE + RING.lane * Math.sin(angle), MIDDLE + RING.lane * Math.cos(angle)];
    const enter = 0.45;
    const leave = (quarters * Math.PI) / 2 - 0.45;
    const start = vehicle.onRing ? 0.12 : enter;
    const steps = Math.max(8, Math.round((leave - start) * 12));
    const ring = Array.from({ length: steps + 1 }, (_, step) => on(start + ((leave - start) * step) / steps));
    // The way out is the way in of the arm it leads to, mirrored.
    const out = ([[left, EDGE + 60], [left, AWAY]] as const).map((point) => rotate(point, vehicle.to));
    const back = out.map((point) => unrotate(point, vehicle.from));
    points = [...(vehicle.onRing ? [] : [[right, WAIT + 38] as const, [right, EDGE + 40] as const]), ...ring, ...back];
  } else if (turn === "straight") {
    points = [[right, WAIT], [right, SIZE - AWAY]];
  } else if (turn === "right") {
    points = [[right, WAIT], ...curve([right, EDGE], [right, right], [EDGE, right]), [AWAY, right]];
  } else {
    // A tight turn: those who turn left towards each other pass without crossing.
    points = [[right, WAIT], ...curve([right, EDGE], [MIDDLE - 6, MIDDLE + 6], [SIZE - EDGE, left]), [SIZE - AWAY, left]];
  }
  return points.map((point) => rotate(point, vehicle.from));
}

const unrotate = (point: Point, arm: Arm): Point =>
  rotate(point, arm === "west" ? "east" : arm === "east" ? "west" : arm);

/** Points a few units apart along the way. */
function dense(points: readonly Point[]): Point[] {
  return points.flatMap((point, index) => {
    const next = points[index + 1];
    if (!next) return [point];
    const steps = Math.max(1, Math.round(Math.hypot(next[0] - point[0], next[1] - point[1]) / 6));
    return Array.from({ length: steps }, (_, step) => [
      point[0] + ((next[0] - point[0]) * step) / steps,
      point[1] + ((next[1] - point[1]) * step) / steps,
    ] as const);
  });
}

const TOUCH = 20;
/** Whether two vehicles would meet. Those that cannot meet need not wait for each other. */
export function waysMeet(scene: JunctionScene, a: Vehicle, b: Vehicle): boolean {
  const second = dense(pathOf(scene, b));
  return dense(pathOf(scene, a)).some(([x, y]) => second.some(([u, v]) => Math.hypot(x - u, y - v) < TOUCH));
}

export const REASONS = ["siren", "red", "ring", "main", "tramAlong", "tram", "left", "right"] as const;
export type Reason = (typeof REASONS)[number];
export interface Wait {
  reason: Reason;
  /** Points of the traffic rules of Ukraine that say so. */
  points: string[];
}

const isRed = (scene: JunctionScene, vehicle: Vehicle): boolean =>
  typeof scene.lights === "object" && !scene.lights.green.includes(vehicle.from);

/**
 * Why `a` lets `b` go first, or null when it need not. One rule after another, from the strongest:
 * special signals, traffic lights, the main road, then the rules of equal roads.
 */
export function yieldsTo(scene: JunctionScene, a: Vehicle, b: Vehicle): Wait | null {
  if (a.kind === "siren") return null;
  const meet = waysMeet(scene, a, b);
  if (b.kind === "siren") return meet ? { reason: "siren", points: ["3.2"] } : null;
  const regulated = typeof scene.lights === "object";
  if (regulated && isRed(scene, a) !== isRed(scene, b)) return isRed(scene, a) ? { reason: "red", points: ["8.7.3 «е»", "16.1"] } : null;
  if (!meet) return null;
  if (scene.layout === "roundabout") return b.onRing && !a.onRing ? { reason: "ring", points: ["16.12"] } : null;
  if (!regulated && scene.main) {
    const [aMain, bMain] = [scene.main.includes(a.from), scene.main.includes(b.from)];
    if (aMain !== bMain) return aMain ? null : { reason: "main", points: ["16.11"] };
  }
  const turning = scene.main !== undefined && !regulated && scene.main[1] !== opposite(scene.main[0]);
  if (a.kind !== "tram" && b.kind === "tram") {
    return a.from === b.from
      ? { reason: "tramAlong", points: [regulated ? "16.6" : "16.13"] }
      : { reason: "tram", points: [regulated ? "16.7" : "16.12"] };
  }
  if (a.kind === "tram" && b.kind !== "tram") return null;
  if (b.from === opposite(a.from)) {
    return turnOf(a) === "left" && turnOf(b) !== "left" ? { reason: "left", points: [regulated ? "16.6" : "16.13"] } : null;
  }
  return b.from === onTheRight(a.from) ? { reason: "right", points: turning ? ["16.14", "16.12"] : ["16.12"] } : null;
}

/** For whom a vehicle still waits, the strongest reason first. */
export function waitsFor(scene: JunctionScene, vehicle: Vehicle, left: readonly Vehicle[]): { other: Vehicle; wait: Wait }[] {
  return left
    .flatMap((other) => {
      const wait = other.id === vehicle.id ? null : yieldsTo(scene, vehicle, other);
      return wait ? [{ other, wait }] : [];
    })
    .sort((a, b) => REASONS.indexOf(a.wait.reason) - REASONS.indexOf(b.wait.reason));
}

/** Everyone who may go now; several at once when their ways do not meet. */
export const mayGo = (scene: JunctionScene, left: readonly Vehicle[]): Vehicle[] =>
  left.filter((vehicle) => waitsFor(scene, vehicle, left).length === 0);

/** The whole order: each group goes together. Empty groups never appear; a scene without a solution ends early. */
export function orderOf(scene: JunctionScene): string[][] {
  const order: string[][] = [];
  let left: readonly Vehicle[] = scene.vehicles;
  while (left.length > 0) {
    const now = mayGo(scene, left);
    if (now.length === 0) break;
    order.push(now.map((vehicle) => vehicle.id));
    left = left.filter((vehicle) => !now.includes(vehicle));
  }
  return order;
}

/** The letter of a car on the scheme: А, Б, В. The learner, the tram and the ambulance have names. */
export function letterOf(scene: JunctionScene, vehicle: Vehicle): string {
  const cars = scene.vehicles.filter((item) => item.kind === "car" && !item.you);
  return ["А", "Б", "В", "Г"][cars.indexOf(vehicle)] ?? "";
}
