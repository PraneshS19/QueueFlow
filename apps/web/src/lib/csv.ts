/** Spreadsheet imports must not interpret user-controlled labels as formulas. */
export function csvText(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          const safe =
            /^[=+\-@]/.test(value.trimStart()) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
          return `"${safe.replaceAll('"', '""')}"`;
        })
        .join(','),
    )
    .join('\r\n');
}
