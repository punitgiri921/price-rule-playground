import { useEffect, useMemo, useRef } from "react";

import { cn } from "@/lib/utils";
import type { SimState } from "@/lib/simulator/engine";

import { FLOW_EDGES, FLOW_H, FLOW_W, LOOP_Y, buildNodes, edgePath, type FlowEdge, type FlowNode } from "./flow-layout";

type NodeStatus = "idle" | "visited" | "active";

function NodeShape({ node, status }: { node: FlowNode; status: NodeStatus }) {
  const { cx, cy, w, h, shape } = node;
  const cls = cn(
    "transition-colors duration-300",
    status === "active" && !node.tone && "fill-primary-soft stroke-primary",
    status === "visited" && !node.tone && "fill-accent stroke-primary/60",
    status !== "idle" && node.tone === "pass" && "fill-yes-soft stroke-yes",
    status !== "idle" && node.tone === "fail" && "fill-no-soft stroke-no",
    status === "idle" &&
      (shape === "diamond"
        ? "fill-secondary stroke-muted-foreground/50"
        : shape === "outcome"
          ? "fill-card stroke-foreground/60"
          : "fill-card stroke-muted-foreground/50"),
  );
  const strokeWidth = status === "active" ? 3 : shape === "outcome" ? 2 : 1.5;
  if (shape === "diamond") {
    const pts = `${cx},${cy - h / 2} ${cx + w / 2},${cy} ${cx},${cy + h / 2} ${cx - w / 2},${cy}`;
    return <polygon points={pts} className={cls} strokeWidth={strokeWidth} strokeLinejoin="round" />;
  }
  return (
    <rect
      x={cx - w / 2}
      y={cy - h / 2}
      width={w}
      height={h}
      rx={shape === "pill" ? h / 2 : shape === "outcome" ? 6 : 10}
      className={cls}
      strokeWidth={strokeWidth}
      strokeDasharray={shape === "outcome" && status === "idle" ? "5 3" : undefined}
    />
  );
}

function EdgeLabel({ edge, lit }: { edge: FlowEdge; lit: boolean }) {
  if (!edge.label) return null;
  const w = edge.label.length * 7.5 + 12;
  return (
    <g opacity={lit ? 1 : 0.85}>
      <rect
        x={edge.lx - w / 2}
        y={edge.ly - 9}
        width={w}
        height={18}
        rx={9}
        className={cn(
          edge.tone === "yes" && "fill-yes",
          edge.tone === "no" && "fill-no",
          edge.tone === "neutral" && "fill-foreground/70",
        )}
      />
      <text
        x={edge.lx}
        y={edge.ly + 4}
        textAnchor="middle"
        className="fill-primary-foreground font-mono text-[11px] font-semibold"
      >
        {edge.label}
      </text>
    </g>
  );
}

export function Flowchart({ state, threshold }: { state: SimState; threshold: number | null }) {
  const nodes = useMemo(() => buildNodes(state.reading, threshold), [state.reading, threshold]);
  const visitedNodes = useMemo(() => new Set(state.visitedNodes), [state.visitedNodes]);
  const visitedEdges = useMemo(() => new Set(state.visitedEdges), [state.visitedEdges]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const lastStep = useRef(0);

  // Keep the active node in view while stepping (not on first load or reset).
  useEffect(() => {
    const moved = state.step !== lastStep.current;
    lastStep.current = state.step;
    if (!moved || state.step === 0 || !state.current) return;
    const node = nodes.find((n) => n.id === state.current);
    const svg = svgRef.current;
    const box = scrollRef.current;
    if (!node || !svg || !box) return;
    const rect = svg.getBoundingClientRect();
    const scale = rect.width / FLOW_W;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = reduce ? "auto" : "smooth";
    const nodeY = rect.top + node.cy * scale;
    if (nodeY < 260 || nodeY > window.innerHeight - 110) {
      window.scrollBy({ top: nodeY - window.innerHeight * 0.55, behavior });
    }
    if (box.scrollWidth > box.clientWidth) {
      box.scrollTo({ left: node.cx * scale - box.clientWidth / 2, behavior });
    }
  }, [state.step, state.current, nodes]);

  const edges = [...FLOW_EDGES].sort((a, b) => {
    const rank = (x: FlowEdge) => (x.id === state.lastEdge ? 2 : visitedEdges.has(x.id) ? 1 : 0);
    return rank(a) - rank(b);
  });
  const activeEdge = FLOW_EDGES.find((x) => x.id === state.lastEdge);

  return (
    <div ref={scrollRef} className="overflow-x-auto">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${FLOW_W} ${FLOW_H}`}
        className="mx-auto block w-full max-w-[860px] min-w-[620px] font-sans"
        role="img"
        aria-label="Flowchart of startup configuration validation, the reading loop with one retry, Rule B and Rule C, with the active step highlighted"
      >
        <defs>
          {(["neutral", "yes", "no", "active"] as const).map((tone) => (
            <marker
              key={tone}
              id={`arrow-${tone}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path
                d="M0 0 L10 5 L0 10 z"
                className={cn(
                  tone === "neutral" && "fill-muted-foreground",
                  tone === "yes" && "fill-yes",
                  tone === "no" && "fill-no",
                  tone === "active" && "fill-primary",
                )}
              />
            </marker>
          ))}
        </defs>

        {(
          [
            ["1 · STARTUP — VALIDATE CONFIGURATION", 24],
            ["2 · READING LOOP — VALIDATE, RETRY ONCE, RULE B", LOOP_Y + 6],
          ] as const
        ).map(([label, y]) => (
          <text key={label} x={24} y={y} className="fill-muted-foreground font-mono text-[11px] font-semibold tracking-wide">
            {label}
          </text>
        ))}
        <text x={560} y={LOOP_Y + 800} className="fill-muted-foreground font-mono text-[11px] font-semibold tracking-wide">
          3 · AFTER READING 3 — RULE C
        </text>
        <text
          x={32}
          y={LOOP_Y + 560}
          className="fill-muted-foreground text-[11px]"
          transform={`rotate(-90 32 ${LOOP_Y + 560})`}
          textAnchor="middle"
        >
          loop back for the next reading
        </text>

        {edges.map((edge) => {
          const active = edge.id === state.lastEdge;
          const visited = visitedEdges.has(edge.id);
          return (
            <path
              key={edge.id}
              d={edgePath(edge.points)}
              fill="none"
              strokeLinejoin="round"
              strokeWidth={active ? 4 : visited ? 3 : 2}
              opacity={active || visited ? 1 : 0.55}
              markerEnd={`url(#arrow-${active ? "active" : edge.tone})`}
              className={cn(
                "transition-[stroke-width,opacity] duration-300",
                active && "flow-edge-active stroke-primary",
                !active && edge.tone === "yes" && "stroke-yes",
                !active && edge.tone === "no" && "stroke-no",
                !active && edge.tone === "neutral" && (visited ? "stroke-foreground/70" : "stroke-muted-foreground"),
              )}
            />
          );
        })}

        {FLOW_EDGES.map((edge) => (
          <EdgeLabel key={edge.id} edge={edge} lit={visitedEdges.has(edge.id)} />
        ))}

        {nodes.map((node) => {
          const status: NodeStatus =
            node.id === state.current ? "active" : visitedNodes.has(node.id) ? "visited" : "idle";
          const lineH = 16;
          const top = node.cy - ((node.lines.length - 1) * lineH) / 2 + 4.5;
          return (
            <g
              key={node.id}
              data-testid={`node-${node.id}`}
              data-status={status}
              className={status === "active" ? "flow-node-active" : undefined}
            >
              <NodeShape node={node} status={status} />
              {node.lines.map((line, i) => (
                <text
                  key={i}
                  x={node.cx}
                  y={top + i * lineH}
                  textAnchor="middle"
                  className={cn(
                    "fill-foreground text-[13px]",
                    node.shape === "outcome" && "font-mono font-semibold",
                    (i === 0 || node.shape === "diamond" || node.shape === "pill") && "font-semibold",
                  )}
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}

        {activeEdge && (
          <circle
            key={state.step}
            r={7}
            className="flow-dot fill-primary stroke-card"
            strokeWidth={2}
            style={{ offsetPath: `path("${edgePath(activeEdge.points)}")` }}
          />
        )}
      </svg>
    </div>
  );
}
