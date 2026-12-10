import React, { useId } from "react";
import { GlassCard, focusRingClassName } from "@/components/ui";
import { cn } from "@/lib/utils";
import { mutedTextClassName, tableBodyClassName, tableHeadClassName } from "./admin-styles";

/** One column of a chart's fallback data table. */
export interface ChartColumn<Row> {
  header: string;
  cell: (row: Row) => string | number;
}

interface ChartFigureProps<Row> {
  title: string;
  /** One-sentence summary read with the chart (what it shows, how series differ). */
  description: string;
  rows: readonly Row[];
  columns: ReadonlyArray<ChartColumn<Row>>;
  rowKey: (row: Row) => string;
  /** The visual chart. */
  children: React.ReactNode;
}

/**
 * Accessible chart wrapper: a labelled `<figure>` whose caption carries the
 * title and summary, plus a native disclosure with the same numbers as a
 * table, so the data is available without relying on colour, hover or the SVG.
 */
export function ChartFigure<Row>({
  title,
  description,
  rows,
  columns,
  rowKey,
  children,
}: ChartFigureProps<Row>): React.ReactElement {
  const titleId = useId();
  const descriptionId = useId();
  const [firstColumn, ...valueColumns] = columns;

  return (
    <GlassCard className="space-y-3 p-5">
      <figure aria-labelledby={titleId} aria-describedby={descriptionId} className="space-y-3">
        <figcaption className="space-y-1">
          <h3 id={titleId} className="text-sm font-bold">
            {title}
          </h3>
          <p id={descriptionId} className={cn("text-xs", mutedTextClassName)}>
            {description}
          </p>
        </figcaption>
        <div className="h-56 text-slate-600 dark:text-slate-300">{children}</div>
      </figure>

      <details className="text-xs">
        <summary
          className={cn(
            "inline-flex min-h-6 cursor-pointer items-center rounded font-semibold text-violet-800 dark:text-violet-300",
            focusRingClassName
          )}
        >
          View data table
          <span className="sr-only">: {title}</span>
        </summary>
        <table className="mt-2 w-full text-left">
          <caption className="sr-only">{title}</caption>
          <thead className={tableHeadClassName}>
            <tr>
              {columns.map((column) => (
                <th key={column.header} scope="col" className="py-1.5 pr-3 font-semibold">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={tableBodyClassName}>
            {rows.map((row) => (
              <tr key={rowKey(row)}>
                <th scope="row" className="py-1.5 pr-3 font-medium">
                  {firstColumn.cell(row)}
                </th>
                {valueColumns.map((column) => (
                  <td key={column.header} className="py-1.5 pr-3 tabular-nums">
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </GlassCard>
  );
}
