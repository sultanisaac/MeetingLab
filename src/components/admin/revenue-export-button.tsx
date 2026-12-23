'use client';

import * as React from 'react';
import { Download } from 'lucide-react';
import type { Invoice } from '@/domain/schemas';
import { downloadCsvFile } from '@/lib/export-csv';
import { Button } from '@/components/ui/button';

export function RevenueExportButton({ invoices }: { invoices: Invoice[] }) {
  const handleExport = () => {
    const rows = invoices.map((inv) => [
      inv.invoiceNumber,
      inv.billedToName,
      inv.billedToEmail,
      inv.type,
      inv.status,
      inv.subtotalIdr,
      inv.taxIdr,
      inv.totalIdr,
      inv.paymentChannel ?? '',
      inv.dueDate,
      inv.paidAt ?? '',
    ]);
    downloadCsvFile(
      `meetinglab-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Invoice Number',
        'Company / Payer',
        'Email',
        'Type',
        'Status',
        'Subtotal (IDR)',
        'PPN 11% (IDR)',
        'Total (IDR)',
        'Payment Channel',
        'Due Date (WIB)',
        'Paid At (UTC)',
      ],
      rows,
    );
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleExport}>
      <Download className="h-3.5 w-3.5" />
      Export Invoices CSV
    </Button>
  );
}

