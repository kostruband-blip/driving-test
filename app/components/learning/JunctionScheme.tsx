import { type ReactNode, useEffect, useRef } from "react";

import type { Arm, JunctionScene, Vehicle } from "@/domain/content/junction";
import { HALF_ROAD, type Point, RING, SIZE, letterOf, pathOf, rotate } from "@/domain/learning/junction";
import styles from "./JunctionScheme.module.css";

const MIDDLE = SIZE / 2;
const EDGE = MIDDLE + HALF_ROAD;
/** The word on sign 2.2; the same in every language. */
const STOP = "STOP";
const ROAD = "#4d5566";
const WHITE = "#fff";
const ANGLE: Record<Arm, number> = { south: 0, west: 90, north: 180, east: 270 };
const CAR_COLORS = ["#c62828", "#8a5a00", "#6a1b9a", "#00695c"];

export function vehicleColor(scene: JunctionScene, vehicle: Vehicle): string {
  if (vehicle.you) return "#0b5fe0";
  if (vehicle.kind === "tram") return "#00695c";
  if (vehicle.kind === "siren") return "#b00020";
  return CAR_COLORS[scene.vehicles.filter((item) => item.kind === "car" && !item.you).indexOf(vehicle)] ?? ROAD;
}

/** The part of the way that shows where a vehicle is going. */
function hintOf(points: readonly Point[]): Point[] {
  const near = ([x, y]: Point) => Math.abs(x - MIDDLE) <= 108 && Math.abs(y - MIDDLE) <= 108;
  const fine = points.flatMap((point, index) => {
    const next = points[index + 1];
    if (!next) return [point];
    const steps = Math.ceil(Math.hypot(next[0] - point[0], next[1] - point[1]) / 4) || 1;
    return Array.from({ length: steps }, (_, step) => [point[0] + ((next[0] - point[0]) * step) / steps, point[1] + ((next[1] - point[1]) * step) / steps] as const);
  });
  return fine.filter(near);
}

const line = (points: readonly Point[]) => points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

function Way({ points, color }: { points: readonly Point[]; color: string }) {
  const shown = hintOf(points);
  const [x, y] = shown[shown.length - 1]!;
  const [u, v] = shown[Math.max(0, shown.length - 4)]!;
  const angle = (Math.atan2(y - v, x - u) * 180) / Math.PI;
  return (
    <g>
      <path d={line(shown)} fill="none" stroke={WHITE} strokeWidth={7} strokeOpacity={0.55} />
      <path d={line(shown)} fill="none" stroke={color} strokeWidth={4} strokeDasharray="9 6" />
      <path d="M12 0-4 8V-8z" fill={color} stroke={WHITE} strokeWidth={1.5} transform={`translate(${x} ${y}) rotate(${angle})`} />
    </g>
  );
}

const DURATION = 1500;

/** A vehicle seen from above. When it leaves, it follows its way and is then gone. */
function Car({ scene, vehicle, moving, marks, onGone, onPick }: {
  scene: JunctionScene;
  vehicle: Vehicle;
  moving: boolean;
  marks: { you: string; tram: string };
  onGone: () => void;
  onPick: () => void;
}) {
  const group = useRef<SVGGElement>(null);
  const track = useRef<SVGPathElement>(null);
  const label = useRef<SVGGElement>(null);
  const done = useRef(onGone);
  useEffect(() => { done.current = onGone; });
  const points = pathOf(scene, vehicle);
  const d = line(points);
  const first = points[0]!;
  const second = points[1]!;
  const heading = (Math.atan2(second[1] - first[1], second[0] - first[0]) * 180) / Math.PI + 90;

  useEffect(() => {
    if (!moving) return;
    const path = track.current!;
    const length = path.getTotalLength();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      done.current();
      return;
    }
    let frame = 0;
    let start: number | null = null;
    const step = (time: number) => {
      start ??= time;
      const share = Math.min(1, (time - start) / DURATION);
      // Starts gently, then keeps its speed.
      const at = length * (share < 0.3 ? (share * share) / 0.51 : (share - 0.15) / 0.85);
      const behind = path.getPointAtLength(Math.max(0, at - 9));
      const ahead = path.getPointAtLength(Math.min(length, at + 9));
      const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI + 90;
      const { x, y } = path.getPointAtLength(at);
      group.current?.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
      label.current?.setAttribute("transform", `rotate(${-angle})`);
      if (share < 1) frame = requestAnimationFrame(step);
      else done.current();
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [moving, d]);

  const color = vehicleColor(scene, vehicle);
  const [width, height] = vehicle.kind === "tram" ? [26, 64] : vehicle.kind === "siren" ? [26, 46] : [26, 44];
  return (
    <>
      <path ref={track} d={d} fill="none" />
      <g ref={group} className={styles.car} transform={`translate(${first[0]} ${first[1]}) rotate(${heading})`} onClick={onPick}>
        <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={vehicle.kind === "tram" ? 4 : 7} fill={vehicle.kind === "siren" ? WHITE : color} stroke={vehicle.kind === "siren" ? color : WHITE} strokeWidth={vehicle.kind === "siren" ? 3 : 2} />
        <rect x={-width / 2 + 4} y={-height / 2 + 5} width={width - 8} height={7} rx={2} fill="#cfe3ff" />
        {vehicle.kind === "siren" ? <rect x={-8} y={-9} width={16} height={5} rx={2} fill="#1565ff" /> : null}
        {/* The label stands upright, a little behind the windscreen. */}
        <g transform="translate(0 5)"><g ref={label} transform={`rotate(${-heading})`}>
          {vehicle.kind === "siren"
            ? <path d="M-3 1h6v5h5v6h-5v5h-6v-5h-5V6h5z" fill={color} transform="translate(0 -5)" />
            : <text y={vehicle.you ? 4 : 6} textAnchor="middle" fontSize={vehicle.you ? 11 : 16} fontWeight={800} fill={WHITE}>{vehicle.you ? marks.you : vehicle.kind === "tram" ? marks.tram : letterOf(scene, vehicle)}</text>}
        </g></g>
      </g>
    </>
  );
}

/** Small copies of the real signs: 2.1, 2.2, 2.3 and 4.10. */
function Sign({ kind }: { kind: "yield" | "stop" | "main" | "ring" }) {
  switch (kind) {
    case "yield": return <path d="M-15-13h30L0 14z" fill={WHITE} stroke="#d32f2f" strokeWidth={5} strokeLinejoin="round" />;
    case "stop": return (
      <>
        <path d="M-6.5-16h13L16-6.5v13L6.5 16h-13L-16 6.5v-13z" fill="#d32f2f" stroke={WHITE} strokeWidth={1.5} />
        <text y={3.5} textAnchor="middle" fontSize={10} fontWeight={800} fill={WHITE}>{STOP}</text>
      </>
    );
    case "main": return <><path d="M0-17 17 0 0 17-17 0z" fill={WHITE} stroke="#333" strokeWidth={1} /><path d="M0-11 11 0 0 11-11 0z" fill="#ffc61a" stroke="#333" strokeWidth={0.8} /></>;
    case "ring": return (
      <>
        <circle r={16} fill="#1565c0" stroke={WHITE} strokeWidth={1.5} />
        {[0, 120, 240].map((angle) => (
          <g key={angle} transform={`rotate(${angle})`}><path d="M7.8-4.5A9 9 0 0 0-4.5-7.8" fill="none" stroke={WHITE} strokeWidth={3} /><path d="M-9.5-4.8l3-6 3.8 5.2z" fill={WHITE} /></g>
        ))}
      </>
    );
  }
}

/** Plate 7.8: the thick line is the main road; the driver who reads it comes from below. */
function MainRoadPlate({ main, arm }: { main: readonly Arm[]; arm: Arm }) {
  const spoke = (to: Arm) => {
    const [x, y] = rotate([MIDDLE, MIDDLE + 11], to);
    return [x - MIDDLE, y - MIDDLE] as const;
  };
  const [a, b] = [spoke(main[0]!), spoke(main[1]!)];
  return (
    <g>
      <rect x={-15} y={-15} width={30} height={30} rx={2} fill={WHITE} stroke="#333" />
      <g transform={`rotate(${-ANGLE[arm]})`} stroke="#111" fill="none">
        <path d="M0-11V11M-11 0H11" strokeWidth={2} />
        <path d={`M${a.join(" ")}Q0 0 ${b.join(" ")}`} strokeWidth={6} />
      </g>
    </g>
  );
}

function Lights({ color }: { color: "red" | "yellow" | "green" }) {
  return (
    <g>
      <rect x={-9} y={-24} width={18} height={48} rx={5} fill="#1b1f27" stroke={WHITE} />
      {(["red", "yellow", "green"] as const).map((name, index) => (
        <circle key={name} cy={-15 + index * 15} r={5.5} fill={name === color ? { red: "#ff4136", yellow: "#ffc61a", green: "#2ecc55" }[name] : "#454c59"} />
      ))}
      {color === "yellow" ? <path d="M-14-6-19-9M-14 0h-6M-14 6l-5 3M14-6l5-3M14 0h6M14 6l5 3" stroke="#d48a00" strokeWidth={2} /> : null}
    </g>
  );
}

/** What a driver who comes from this arm sees at the junction. */
function Posts({ scene, arm, switched }: { scene: JunctionScene; arm: Arm; /** Everyone with the first green light has left. */ switched: boolean }) {
  const posts: { key: string; node: ReactNode }[] = [];
  if (scene.lights) {
    const color = scene.lights === "flashing" ? "yellow" : scene.lights.green.includes(arm) !== switched ? "green" : "red";
    posts.push({ key: "lights", node: <Lights color={color} /> });
  }
  if (scene.layout === "roundabout") posts.push({ key: "ring", node: <Sign kind="ring" /> });
  if (scene.main) {
    posts.push({ key: "sign", node: <Sign kind={scene.main.includes(arm) ? "main" : scene.secondarySign!} /> });
    const straight = Math.abs(ANGLE[scene.main[0]] - ANGLE[scene.main[1]]) === 180;
    if (!straight) posts.push({ key: "plate", node: <MainRoadPlate main={scene.main} arm={arm} /> });
  }
  const away = scene.layout === "roundabout" ? 112 : 30;
  return posts.map(({ key, node }, index) => {
    // One after another along the right side of the road, always upright.
    const [x, y] = rotate([EDGE + 24, EDGE + away + index * (arm === "south" || arm === "north" ? 42 : 40)], arm);
    return <g key={key} transform={`translate(${x} ${y})`}>{node}</g>;
  });
}

export function JunctionScheme({ scene, gone, moving, marks, label, onGone, onPick }: {
  scene: JunctionScene;
  gone: readonly string[];
  moving: string | null;
  /** What is written on the learner's car and on the tram. */
  marks: { you: string; tram: string };
  label: string;
  onGone: (id: string) => void;
  onPick: (id: string) => void;
}) {
  const waiting = scene.vehicles.filter((vehicle) => !gone.includes(vehicle.id));
  const tram = scene.vehicles.find((vehicle) => vehicle.kind === "tram");
  const green = typeof scene.lights === "object" ? scene.lights.green : null;
  const onRed = (vehicle: Vehicle) => green !== null && !green.includes(vehicle.from);
  const switched = scene.vehicles.some(onRed) && waiting.every(onRed);
  const round = scene.layout === "roundabout";
  const stop = round ? MIDDLE + RING.outer + 6 : EDGE + 8;
  return (
    <svg className={styles.scheme} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={label}>
      <rect width={SIZE} height={SIZE} fill="#cfe0c8" />
      {scene.arms.map((arm) => (
        <g key={arm} transform={`rotate(${ANGLE[arm]} ${MIDDLE} ${MIDDLE})`}>
          <rect x={MIDDLE - HALF_ROAD} y={MIDDLE} width={HALF_ROAD * 2} height={MIDDLE} fill={ROAD} />
        </g>
      ))}
      {round ? (
        <>
          <circle cx={MIDDLE} cy={MIDDLE} r={RING.outer} fill={ROAD} />
          <circle cx={MIDDLE} cy={MIDDLE} r={RING.inner} fill="#cfe0c8" stroke={WHITE} strokeWidth={2} />
        </>
      ) : <rect x={MIDDLE - HALF_ROAD} y={MIDDLE - HALF_ROAD} width={HALF_ROAD * 2} height={HALF_ROAD * 2} fill={ROAD} />}
      {scene.arms.map((arm) => (
        <g key={arm} transform={`rotate(${ANGLE[arm]} ${MIDDLE} ${MIDDLE})`}>
          <path d={`M${MIDDLE} ${stop}V${SIZE}`} stroke={WHITE} strokeWidth={2.5} />
          <path d={`M${MIDDLE} ${stop}H${EDGE}`} stroke={WHITE} strokeWidth={round ? 3 : 5} strokeDasharray={round ? "7 5" : undefined} />
        </g>
      ))}
      {tram ? (
        <g transform={`rotate(${ANGLE[tram.from]} ${MIDDLE} ${MIDDLE})`} stroke="#aeb6c4" strokeWidth={2}>
          {[-20, -10, 10, 20].map((offset) => <path key={offset} d={`M${MIDDLE + offset} 0V${SIZE}`} />)}
        </g>
      ) : null}
      {scene.arms.map((arm) => <Posts key={arm} scene={scene} arm={arm} switched={switched} />)}
      {waiting.filter((vehicle) => vehicle.id !== moving).map((vehicle) => <Way key={vehicle.id} points={pathOf(scene, vehicle)} color={vehicleColor(scene, vehicle)} />)}
      {waiting.map((vehicle) => (
        <Car
          key={vehicle.id}
          scene={scene}
          vehicle={vehicle}
          moving={vehicle.id === moving}
          marks={marks}
          onGone={() => onGone(vehicle.id)}
          onPick={() => onPick(vehicle.id)}
        />
      ))}
    </svg>
  );
}
