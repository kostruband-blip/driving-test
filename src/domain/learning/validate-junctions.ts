import { junctionSetSchema } from "../content/junction.ts";
import { orderOf, waitsFor } from "./junction.ts";

/** Every scheme must have a solution, a task and only rules that are in the register of checked norms. */
export function validateJunctions(value: unknown, knownPoints: ReadonlySet<string>): string[] {
  const parsed = junctionSetSchema.safeParse(value);
  if (!parsed.success) return parsed.error.issues.map((issue) => `junctions.${issue.path.join(".")}: ${issue.message}`);
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const scene of parsed.data.scenes) {
    if (ids.has(scene.id)) problems.push(`junctions: duplicate ${scene.id}`);
    ids.add(scene.id);
    const say = (text: string) => problems.push(`junction ${scene.id}: ${text}`);
    const { vehicles, arms } = scene;
    if (new Set(vehicles.map((vehicle) => vehicle.id)).size !== vehicles.length) say("two vehicles with one id");
    if (vehicles.filter((vehicle) => vehicle.you).length !== 1) say("needs exactly one learner");
    if (vehicles.some((vehicle) => vehicle.from === vehicle.to || !arms.includes(vehicle.from) || !arms.includes(vehicle.to))) say("a vehicle uses a road that is not there");
    if (new Set(vehicles.map((vehicle) => `${vehicle.from}:${vehicle.kind === "tram"}`)).size !== vehicles.length) say("two vehicles stand in one place");
    if (Boolean(scene.main) !== Boolean(scene.secondarySign)) say("a main road needs a sign on the secondary one");
    const order = orderOf(scene);
    if (order.flat().length !== vehicles.length) say("nobody may go: the order has no solution");
    if (order.length < 2) say("everyone goes at once: nothing to decide");
    for (const vehicle of vehicles) {
      for (const { wait } of waitsFor(scene, vehicle, vehicles)) {
        for (const point of wait.points) if (!knownPoints.has(point)) say(`unknown point ${point}`);
      }
    }
  }
  return problems;
}
