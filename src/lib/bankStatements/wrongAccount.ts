/**
 * Extrato enviado na conta errada (Clínica Aniella, 21/12: arquivo da CEF São Lucas entrou na CEF Aniella).
 * Quando todas as linhas do arquivo já existem em OUTRA conta da mesma empresa e nem todas existem na conta
 * escolhida, o arquivo provavelmente é da outra conta. É só aviso com confirmação: nunca bloqueia.
 */
import { sameBankEntryText } from './parsers';

export interface FileLine { data: string; tipo: string; valor: number; descricao: string }
export interface OtherAccountRows { accountId: string; nome: string; rows: FileLine[] }

const key = (r: { data: string; tipo: string; valor: number }) => `${r.data}|${r.tipo}|${Math.round(Number(r.valor) * 100)}`;
/** Menos que isso é coincidência possível (ex.: uma única tarifa igual nas duas contas). */
export const MIN_LINES_FOR_WRONG_ACCOUNT = 3;

/**
 * @param file linhas efetivadas do arquivo.
 * @param existingAtDestination quantas dessas linhas já existem na conta escolhida.
 */
export function likelyOtherAccount(file: FileLine[], existingAtDestination: number, others: OtherAccountRows[]): { accountId: string; nome: string } | null {
  if (file.length < MIN_LINES_FOR_WRONG_ACCOUNT || existingAtDestination >= file.length) return null;
  for (const o of others) {
    const pool = new Map<string, FileLine[]>();
    o.rows.forEach(r => pool.set(key(r), [...(pool.get(key(r)) ?? []), r]));
    // Uma linha gravada cobre uma linha do arquivo: mesmo dia, sentido, valor e texto equivalente.
    const all = file.every(f => {
      const list = pool.get(key(f));
      const pos = list?.findIndex(r => sameBankEntryText(r.descricao ?? '', f.descricao)) ?? -1;
      if (!list || pos < 0) return false;
      list.splice(pos, 1);
      return true;
    });
    if (all) return { accountId: o.accountId, nome: o.nome };
  }
  return null;
}
