import * as XLSX from 'xlsx';
import { idText, isIdHeader } from './cardSheetParse';

/** Monta planilha .xlsx garantindo que colunas de código (Stone ID, NSU, Stonecode…) saiam como texto e com largura aberta no Excel. */
export function buildCardSheetWorkbook(cols: string[], rows: unknown[][], sheetName = 'Planilha'): XLSX.WorkBook {
  const aoa: unknown[][] = [cols, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const widths = cols.map((c, k) => {
    const isId = isIdHeader(c);
    let maxLen = c.length;
    for (let r = 1; r < aoa.length; r++) {
      const v = aoa[r][k];
      if (v === '' || v == null) continue;
      const text = isId ? String(idText(v) ?? '') : String(v);
      if (text.length > maxLen) maxLen = text.length;
      if (isId) {
        const ref = XLSX.utils.encode_cell({ r, c: k });
        ws[ref] = { t: 's', v: text };
      }
    }
    return { wch: isId ? Math.max(20, maxLen + 2) : Math.min(40, Math.max(12, maxLen + 2)) };
  });
  ws['!cols'] = widths;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  return wb;
}

export function buildCardSheetFromObjects(list: Record<string, unknown>[], sheetName = 'Planilha'): XLSX.WorkBook {
  const cols = list.length ? Object.keys(list[0]) : [];
  const rows = list.map(item => cols.map(c => item[c] ?? ''));
  return buildCardSheetWorkbook(cols, rows, sheetName);
}