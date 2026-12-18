'use client';

import React, { useId } from 'react';
import { ResponsiveContainer, AreaChart, Area } from 'recharts';

/** Tiny trend line for KPI cards: no axes or grid, decorative (the card text carries the numbers). */
export function Sparkline({ data, color, height = 36 }: { data: number[]; color: string; height?: number }) {
  const id = useId().replace(/:/g, '');
  if (data.length < 2 || data.every((v) => v === 0)) return <div style={{ height }} aria-hidden />;
  const points = data.map((value, i) => ({ i, value }));
  return (
    <div style={{ height }} aria-hidden className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#spark-${id})`}
            isAnimationActive={false}
            dot={false}
            activeDot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
