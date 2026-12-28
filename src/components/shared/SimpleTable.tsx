import type { ReactNode } from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { EmptyState } from './EmptyState';

export type Column<T> = [header: string, cell: (row: T, index: number) => ReactNode];

export function SimpleTable<T>({ columns, rows, empty, dense }: { columns: Column<T>[]; rows: T[]; empty: string; dense?: boolean }) {
  if (rows.length === 0) return <Paper sx={{ mb: 2 }}><EmptyState message={empty} /></Paper>;
  return (
    <TableContainer component={Paper} sx={{ mb: 2, ...(dense ? { '& .MuiTableCell-root': { py: 0.25 } } : {}) }}>
      <Table size="small">
        <TableHead>
          <TableRow>{columns.map(([header]) => <TableCell key={header}>{header}</TableCell>)}</TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>{columns.map(([header, cell]) => <TableCell key={header}>{cell(row, i)}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
