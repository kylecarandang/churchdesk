/**
 * Protects spreadsheet cells against CSV formula injection (=, +, -, @, tab, CR)
 * and applies RFC 4180 quoting.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Neutralize formula prefixes in spreadsheet software
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  metadataLines: string[] = []
): string {
  const lines: string[] = [];
  for (const line of metadataLines) {
    lines.push(escapeCsvCell(line));
  }
  if (metadataLines.length > 0) {
    lines.push('');
  }
  lines.push(headers.map((h) => escapeCsvCell(h)).join(','));
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }
  // UTF-8 BOM ensures Excel / LibreOffice opens Philippine Peso ₱ properly
  return `\uFEFF${lines.join('\r\n')}`;
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  metadataLines: string[] = []
): void {
  const content = buildCsvContent(headers, rows, metadataLines);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
