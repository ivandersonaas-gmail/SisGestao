export const FINAL_STATUSES = ['ASSINADO', 'DISP_RETIRADA', 'FINALIZADO', 'ANUENCIA_SOLO'];
export const ARCHIVED_STATUSES = ['ARQUIVADO'];
export const DELIVERY_STATUSES = ['DISP_RETIRADA', 'FINALIZADO'];

/**
 * Converte datas locais (YYYY-MM-DD) para limites exatos em ISO UTC
 * (00:00:00.000 local até 23:59:59.999 local), eliminando deslocamento de fuso.
 */
export function toLocalDayBoundsISO(startDate, endDate) {
  let startIso = null;
  let endIso = null;

  if (startDate) {
    const [y, m, d] = String(startDate).split('-').map(Number);
    if (y && m && d) {
      startIso = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
    }
  }

  if (endDate) {
    const [y, m, d] = String(endDate).split('-').map(Number);
    if (y && m && d) {
      endIso = new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
    }
  }

  return { startIso, endIso };
}

/**
 * Calcula dias úteis decorridos entre `inicio` e `fim` (exclusivo na data inicial,
 * inclusivo na final: mesmo dia útil = 0, próximo dia útil = 1),
 * descontando sábados, domingos e feriados do `feriadosSet` (YYYY-MM-DD).
 */
export function calcularDiasUteis(inicio, fim, feriadosSet = new Set()) {
  if (!inicio || !fim) return 0;
  const s = new Date(inicio);
  const e = new Date(fim);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;

  s.setHours(0, 0, 0, 0);
  e.setHours(0, 0, 0, 0);
  if (s >= e) return 0;

  let dias = 0;
  const atual = new Date(s);
  atual.setDate(atual.getDate() + 1);

  while (atual <= e) {
    const dow = atual.getDay();
    if (dow !== 0 && dow !== 6) {
      const y = atual.getFullYear();
      const m = String(atual.getMonth() + 1).padStart(2, '0');
      const d = String(atual.getDate()).padStart(2, '0');
      if (!feriadosSet.has(`${y}-${m}-${d}`)) {
        dias++;
      }
    }
    atual.setDate(atual.getDate() + 1);
  }

  return dias;
}

/**
 * Calcula a mediana numérica (robusta a outliers).
 */
export function calcularMediana(valores) {
  if (!Array.isArray(valores) || valores.length === 0) return 0;
  const sorted = [...valores].filter(v => typeof v === 'number' && !Number.isNaN(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/**
 * Particiona processos em Ativos, Finalizados e Arquivados garantindo
 * que active + finalized + archived === total.
 */
export function partitionProcessCounts(procs = []) {
  const safe = Array.isArray(procs) ? procs : [];
  let active = 0;
  let finalized = 0;
  let archived = 0;

  for (const p of safe) {
    const st = p?.current_status;
    if (ARCHIVED_STATUSES.includes(st)) {
      archived++;
    } else if (FINAL_STATUSES.includes(st)) {
      finalized++;
    } else {
      active++;
    }
  }

  return {
    total: safe.length,
    active,
    finalized,
    archived
  };
}

/**
 * Calcula a Produção Técnica do analista sem dupla contagem de `ASSINADO`.
 */
export function computeAnalystProductionTotal(entry = {}) {
  return (
    (Number(entry.pareceres) || 0) +
    (Number(entry.anuencias) || 0) +
    (Number(entry.assinaturas) || 0) +
    (Number(entry.atosLicencas) || 0) +
    (Number(entry.anuenciasSolo) || 0)
  );
}

/**
 * Deduplica movimentos de entrega (DISP_RETIRADA / FINALIZADO) por process_id,
 * mantendo no máximo 1 entrega por processo no período.
 */
export function deduplicateDeliveries(movs = []) {
  const safe = Array.isArray(movs) ? movs : [];
  const seen = new Set();
  const result = [];

  for (const m of safe) {
    if (!DELIVERY_STATUSES.includes(m?.status)) continue;
    const pid = m?.process_id;
    if (!pid || seen.has(pid)) continue;
    seen.add(pid);
    result.push(m);
  }

  return result;
}

/**
 * Seleciona exatamente 1 movimento (o mais recente por created_at) por process_id
 * para o Relatório Customizado, preservando 100% dos processos selecionados.
 */
export function selectCustomReportMovements(rawMovs = []) {
  const safe = Array.isArray(rawMovs) ? rawMovs : [];
  const latestMap = new Map();

  for (const m of safe) {
    const pid = m?.process_id;
    if (!pid) continue;
    const existing = latestMap.get(pid);
    if (!existing || new Date(m.created_at) > new Date(existing.created_at)) {
      latestMap.set(pid, m);
    }
  }

  return Array.from(latestMap.values()).sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );
}

