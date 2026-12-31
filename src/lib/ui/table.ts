/** A column of DataTable. */
export interface Column<R> {
  key: string;
  label: string;
  /** Default 'right' (numbers); the first column is a row header. */
  align?: 'left' | 'right';
  format?: (value: unknown, row: R) => string;
}
