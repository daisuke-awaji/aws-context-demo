import type { GraphEdge, GraphNode, Tone } from "@/api/schema";

const W = 358;
const ROW = 56;
const H_NODE = 30;
const TOP = 16;

const stroke: Record<Tone, string> = {
  info: "#52a8ff",
  warn: "#f5a524",
  good: "#45dec4",
  bad: "#ff6166",
  neutral: "#444",
};
const fillOf: Record<Tone, string> = {
  info: "#050d17",
  warn: "#120e05",
  good: "#06120f",
  bad: "#170809",
  neutral: "#111",
};

export function layout(nodes: GraphNode[], edges: GraphEdge[]) {
  const depth = new Map<string, number>();
  nodes.forEach((n) => depth.set(n.id, 0));
  for (let i = 0; i < nodes.length; i++) {
    let changed = false;
    for (const e of edges) {
      const d = (depth.get(e.from) ?? 0) + 1;
      if (depth.has(e.to) && d > depth.get(e.to)!) {
        depth.set(e.to, d);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const rows = new Map<number, GraphNode[]>();
  nodes.forEach((n) => {
    const d = depth.get(n.id)!;
    rows.set(d, [...(rows.get(d) ?? []), n]);
  });
  const pos = new Map<string, { x: number; y: number; w: number; depth: number }>();
  rows.forEach((row, d) => {
    row.forEach((n, i) => {
      const w = Math.min(150, 22 + n.label.length * 6.6);
      const x = ((i + 1) * W) / (row.length + 1);
      pos.set(n.id, { x, y: TOP + d * ROW, w, depth: d });
    });
  });
  const maxDepth = Math.max(0, ...[...depth.values()]);
  return { pos, height: TOP + maxDepth * ROW + H_NODE + 36, maxDepth };
}

export function Graph({ nodes, edges, caption }: { nodes: GraphNode[]; edges: GraphEdge[]; caption?: string }) {
  const { pos, height } = layout(nodes, edges);
  const tone = new Map(nodes.map((n) => [n.id, n.tone]));
  return (
    <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={`グラフ: ${nodes.map((n) => n.label).join("、")}`}>
      <defs>
        <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 8 4 0 8z" fill="#555" />
        </marker>
      </defs>
      <g fill="none" strokeWidth="1.2" markerEnd="url(#arrow)">
        {edges.map((e, i) => {
          const a = pos.get(e.from);
          const b = pos.get(e.to);
          if (!a || !b) return null;
          const skip = b.depth - a.depth > 1;
          const warn = tone.get(e.from) === "warn";
          const d = skip
            ? `M${a.x + a.w / 2} ${a.y + H_NODE / 2} H${W - 8} V${b.y + H_NODE / 2} H${b.x + b.w / 2 + 2}`
            : `M${a.x} ${a.y + H_NODE} C${a.x} ${a.y + H_NODE + 16} ${b.x} ${b.y - 16} ${b.x} ${b.y - 2}`;
          return (
            <path
              key={i}
              className="rise"
              d={d}
              stroke={warn ? "#f5a524" : "#3a3a3a"}
              strokeDasharray={skip || warn ? "4 3" : undefined}
            />
          );
        })}
      </g>
      <g fontFamily="var(--font-mono)" fontSize="10.5">
        {nodes.map((n) => {
          const p = pos.get(n.id)!;
          return (
            <g key={n.id} className="rise" data-testid={`node-${n.id}`}>
              <rect x={p.x - p.w / 2} y={p.y} width={p.w} height={H_NODE} rx="6" fill={fillOf[n.tone]} stroke={stroke[n.tone]} />
              <text x={p.x} y={p.y + 19} textAnchor="middle" fill={n.tone === "neutral" ? "#ededed" : stroke[n.tone]}>
                {n.label}
              </text>
            </g>
          );
        })}
      </g>
      {caption && (
        <text x="8" y={height - 8} fontFamily="var(--font-mono)" fontSize="10" fill="#6b6b6b">
          {caption}
        </text>
      )}
    </svg>
  );
}
