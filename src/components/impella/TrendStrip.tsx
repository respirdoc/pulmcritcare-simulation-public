import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ImpellaState } from "@/lib/impella";

export function TrendStrip({ state }: { state: ImpellaState }) {
  const data = state.history.map((p) => ({
    t: Math.round(p.t),
    map: Math.round(p.map),
    flow: Number(p.flow.toFixed(1)),
    lactate: Number(p.lactate.toFixed(1)),
  }));

  if (data.length < 2) {
    return (
      <div className="rounded-2xl border border-console-border bg-console px-4 py-6 text-sm text-console-muted">
        Trends appear after the first few ticks.
      </div>
    );
  }

  return (
    <div className="console-grid overflow-hidden rounded-2xl border border-console-border p-3 shadow-lg">
      <h3 className="mb-2 font-mono text-2xs uppercase tracking-widest text-console-subtle">
        Trend · MAP / Flow / Lactate
      </h3>
      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
            <XAxis dataKey="t" hide />
            <YAxis yAxisId="map" domain={[20, 120]} hide />
            <YAxis yAxisId="flow" domain={[0, 7]} hide />
            <YAxis yAxisId="lac" domain={[0, 12]} hide />
            <Tooltip
              contentStyle={{
                background: "var(--color-console-2)",
                border: "1px solid var(--color-console-border)",
                borderRadius: 12,
                fontSize: 12,
                color: "var(--color-console-fg)",
              }}
              labelFormatter={(t) => `${t}s`}
            />
            <Line
              yAxisId="map"
              type="monotone"
              dataKey="map"
              stroke="var(--color-art)"
              strokeWidth={1.6}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              yAxisId="flow"
              type="monotone"
              dataKey="flow"
              stroke="var(--color-venous)"
              strokeWidth={1.6}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              yAxisId="lac"
              type="monotone"
              dataKey="lactate"
              stroke="var(--color-vital-warn)"
              strokeWidth={1.6}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
