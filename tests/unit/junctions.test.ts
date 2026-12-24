import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { type JunctionScene, type Vehicle, junctionSetSchema } from "@/domain/content/junction";
import { mayGo, orderOf, turnOf, waitsFor } from "@/domain/learning/junction";
import { validateJunctions } from "@/domain/learning/validate-junctions";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../content/ua/${name}.json`, import.meta.url), "utf8"));
const { scenes } = junctionSetSchema.parse(read("junctions"));
const points = new Set<string>(read("verified-norms").references.filter((item: { sourceId: string }) => item.sourceId === "ua:src:pdr-1306").map((item: { point: string }) => item.point));

const car = (id: string, from: Vehicle["from"], to: Vehicle["to"], more: Partial<Vehicle> = {}): Vehicle => ({ id, kind: "car", from, to, ...more }) as Vehicle;
const cross = (vehicles: Vehicle[], more: Partial<JunctionScene> = {}): JunctionScene =>
  ({ id: "x", title: { uk: "x", ru: "x" }, intro: { uk: "x", ru: "x" }, layout: "cross", arms: ["north", "east", "south", "west"], vehicles, ...more }) as JunctionScene;

describe("junction schemes", () => {
  it("are consistent and use only checked rules", () => {
    expect(validateJunctions(read("junctions"), points)).toEqual([]);
    expect(validateJunctions({ ...read("junctions"), scenes: [{ ...scenes[0], vehicles: scenes[0]!.vehicles.map((vehicle) => ({ ...vehicle, you: undefined })) }] }, points)).not.toEqual([]);
    expect(validateJunctions(read("junctions"), new Set())).not.toEqual([]);
  });

  /** Checked by hand against points 16.1-16.14; a change of the rules engine must not change them unnoticed. */
  it("have the known order", () => {
    const order = Object.fromEntries(scenes.map((scene) => [scene.id, orderOf(scene).map((group) => group.join("+")).join(" ")]));
    expect(order).toMatchInlineSnapshot(`
      {
        "equal-three": "b a you",
        "equal-two": "a you",
        "flashing": "a you+b",
        "green-left": "a you b",
        "main-left": "a you b",
        "main-secondary": "a b you",
        "main-turns": "a you b",
        "main-turns-secondary": "a b you",
        "roundabout": "a+b you",
        "siren": "s you a",
        "stop-both": "b a you",
        "t-equal": "b a you",
        "tram-along": "t+a you",
        "tram-equal": "t+a you",
        "tram-secondary": "you a t",
      }
    `);
  });

  it("know right, left and straight from every side", () => {
    expect(turnOf({ from: "south", to: "east" })).toBe("right");
    expect(turnOf({ from: "south", to: "west" })).toBe("left");
    expect(turnOf({ from: "west", to: "south" })).toBe("right");
    expect(turnOf({ from: "north", to: "south" })).toBe("straight");
  });

  it("let the one on the right go first on equal roads", () => {
    const [a, b] = [car("a", "south", "north"), car("b", "east", "west")];
    expect(waitsFor(cross([a, b]), a, [a, b])).toMatchObject([{ other: { id: "b" }, wait: { reason: "right", points: ["16.12"] } }]);
    expect(waitsFor(cross([a, b]), b, [a, b])).toEqual([]);
  });

  it("make a left turn wait for oncoming traffic, but not for another left turn", () => {
    const left = car("a", "south", "west");
    const straight = car("b", "north", "south");
    expect(waitsFor(cross([left, straight]), left, [left, straight])).toMatchObject([{ wait: { reason: "left" } }]);
    const both = [left, car("b", "north", "east")];
    expect(mayGo(cross(both), both)).toHaveLength(2);
  });

  it("put special signals above the main road and the traffic lights above signs", () => {
    const [main, side] = [car("a", "west", "east"), car("b", "south", "north")];
    const signs = { main: ["west", "east"], secondarySign: "yield" } as const;
    expect(orderOf(cross([main, side], signs as never))).toEqual([["a"], ["b"]]);
    expect(orderOf(cross([main, { ...side, kind: "siren" }], signs as never))).toEqual([["b"], ["a"]]);
    expect(orderOf(cross([main, side], { ...signs, lights: { green: ["south", "north"] } } as never))).toEqual([["b"], ["a"]]);
  });
});
