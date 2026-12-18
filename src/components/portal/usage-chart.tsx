'use client';

import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface MonthlyUsageDatum {
  month: string;
  quotaHours: number;
  overageHours: number;
}

export function UsageHistoryChart({ data }: { data: MonthlyUsageDatum[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#DEE2E6" />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#385660' }} />
          <YAxis tick={{ fontSize: 12, fill: '#385660' }} unit="h" />
          <Tooltip
            contentStyle={{
              backgroundColor: '#162733',
              borderColor: '#596772',
              borderRadius: '12px',
              color: '#FFFFFF',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="quotaHours"
            name="Included quota hours"
            stackId="hours"
            fill="#1F3947"
            radius={[0, 0, 4, 4]}
          />
          <Bar
            dataKey="overageHours"
            name="Overage hours (member -20%)"
            stackId="hours"
            fill="#FDC417"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

