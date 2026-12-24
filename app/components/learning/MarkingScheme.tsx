import type { ReactNode } from "react";

import type { MarkingDrawing } from "@/domain/content/road-element";

const W = "#fff";
const Y = "#ffc61a";
const line = (y: number, color = W, width = 3, dash?: string) => <path d={`M0 ${y}H160`} stroke={color} strokeWidth={width} strokeDasharray={dash} />;
const zigzag = (y: number) => <path d={`M0 ${y}l10-8 10 8 10-8 10 8 10-8 10 8 10-8 10 8 10-8 10 8 10-8 10 8 10-8 10 8 10-8 10 8`} stroke={Y} strokeWidth={3} fill="none" />;
const word = (text: string) => <text x={80} y={51} fill={W} fontSize={30} fontWeight={700} textAnchor="middle">{text}</text>;
/** An arrow along the road whose head may turn aside. */
const arrow = (y: number, turn = 0) => (
  <path
    d={turn === 0 ? `M50 ${y}H100M90 ${y - 6}l12 6-12 6z` : `M50 ${y}H92V${y + turn}M86 ${y + turn - Math.sign(turn) * 2}h12l-6 ${Math.sign(turn) * 10}z`}
    stroke={W}
    strokeWidth={3}
    fill={W}
    fillOpacity={turn === 0 ? 1 : 0}
  />
);

/** The road runs from left to right. */
const ROAD: Record<Exclude<MarkingDrawing, "stripes" | "curb">, ReactNode> = {
  solid: line(40),
  "wide-solid": line(40, W, 7),
  "double-solid": <>{line(36)}{line(44)}</>,
  "yellow-solid": line(68, Y, 4),
  dashed: line(40, W, 3, "18 18"),
  "wide-dashed": line(40, W, 7, "18 12"),
  "double-dashed": <>{line(36, W, 3, "18 12")}{line(44, W, 3, "18 12")}</>,
  "yellow-dashed": line(68, Y, 4, "14 12"),
  "solid-dashed": <>{line(36)}{line(44, W, 3, "18 14")}</>,
  "yellow-box": <path d="M40 10h80v60H40zM40 10l80 60M120 10 40 70M80 10 40 40l40 30 40-30z" stroke={Y} strokeWidth={3} fill="none" />,
  "stop-line": <>{line(40, W, 3, "18 14")}<path d="M112 42v30" stroke={W} strokeWidth={8} /></>,
  triangles: <>{line(40, W, 3, "18 14")}<path d="M108 44l10 4-10 4zM108 53l10 4-10 4zM108 62l10 4-10 4z" fill={W} /></>,
  "bike-crossing": <><path d="M64 8v64M96 8v64" stroke={W} strokeWidth={8} strokeDasharray="8 8" /></>,
  "yellow-zigzag": zigzag(66),
  arrows: <>{line(40, W, 3, "18 14")}{arrow(24)}{arrow(54, 10)}</>,
  merge: <>{line(40, W, 3, "18 14")}<path d="M50 24h14l26 24M84 50l14 5-6-13z" stroke={W} strokeWidth={3} fill="none" /></>,
  yield: <path d="M54 24v32l56-16z" stroke={W} strokeWidth={5} fill="none" />,
  "stop-word": word("STOP"),
};

/** A plain scheme drawn by the site; the name of the marking stands next to it, so the picture itself is silent. */
export function MarkingScheme({ drawing }: { drawing: MarkingDrawing }) {
  return (
    <svg viewBox="0 0 160 80" width={160} height={80} aria-hidden focusable="false">
      {drawing === "stripes" ? (
        <>
          <rect width={160} height={80} fill="#dce2ee" />
          <rect x={62} y={8} width={36} height={72} fill={W} />
          <path d="M62 28 98 10v14L62 42zM62 54l36-18v14L62 68zM80 80l18-9v9z" fill="#121a2c" />
          <rect x={62} y={8} width={36} height={72} fill="none" stroke="#121a2c" />
        </>
      ) : drawing === "curb" ? (
        <>
          <rect width={160} height={40} fill="#dce2ee" />
          <rect y={40} width={160} height={40} fill="#4d5566" />
          <path d="M0 40H160" stroke={W} strokeWidth={14} />
          <path d="M0 40H160" stroke="#121a2c" strokeWidth={14} strokeDasharray="20 20" />
        </>
      ) : (
        <>
          <rect width={160} height={80} fill="#4d5566" />
          {ROAD[drawing]}
        </>
      )}
    </svg>
  );
}
