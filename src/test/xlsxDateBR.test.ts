// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { parseXLSX } from '@/lib/bankStatements/parsers';

const f = '/mnt/user-uploads/project/Extrato_C6_17-11_a_02-12-2026.xlsx';
describe('extrato C6 em Excel com formato americano', () => {
  it.skipIf(!existsSync(f))('lê 01/12/2026 como 1º de dezembro', () => {
    const b = readFileSync(f);
    const r = parseXLSX(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    expect(r.transactions.length).toBe(12);
    expect(new Set(r.transactions.map(t => t.data))).toEqual(new Set(['2026-12-01']));
  });
});
