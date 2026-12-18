'use client';

import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatIDR } from '@/domain/format';

export interface RevenueSeriesPoint {
  month: string;
  mrrIdr: number;
  bookingsIdr: number;
}

export interface OccupancyHubPoint {
  hub: string;
  occupancyPct: number;
  bookingsCount: number;
}

export function RevenueChartsClient({
  revenueSeries,
  occupancyByHub,
}: {
  revenueSeries: RevenueSeriesPoint[];
  occupancyByHub: OccupancyHubPoint[];
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-7">
        <h2 className="text-base font-bold text-navy-900">
          Monthly Revenue Mix (MRR vs. Hourly Rooms)
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">In IDR millions across all 3 Jakarta hubs</p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={revenueSeries} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DEE2E6" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#385660' }} />
              <YAxis
                tick={{ fontSize: 11, fill: '#385660' }}
                tickFormatter={(v: number) => `${Math.round(v / 1_000_000)}jt`}
              />
              <Tooltip
                formatter={(value) => formatIDR(Number(value ?? 0))}
                contentStyle={{
                  backgroundColor: '#162733',
                  borderColor: '#596772',
                  borderRadius: '12px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="mrrIdr"
                name="Virtual Office MRR"
                stackId="1"
                stroke="#1F3947"
                fill="#1F3947"
                fillOpacity={0.85}
              />
              <Area
                type="monotone"
                dataKey="bookingsIdr"
                name="Meeting Room Bookings"
                stackId="1"
                stroke="#E5AE0A"
                fill="#FDC417"
                fillOpacity={0.85}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-5">
        <h2 className="text-base font-bold text-navy-900">30-Day Room Occupancy by Hub</h2>
        <p className="mt-0.5 text-xs text-slate-500">Utilization % across business hours (WIB)</p>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={occupancyByHub} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DEE2E6" />
              <XAxis dataKey="hub" tick={{ fontSize: 12, fill: '#385660' }} />
              <YAxis tick={{ fontSize: 12, fill: '#385660' }} unit="%" domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#162733',
                  borderColor: '#596772',
                  borderRadius: '12px',
                  color: '#FFFFFF',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="occupancyPct"
                name="Occupancy %"
                fill="#FDC417"
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

