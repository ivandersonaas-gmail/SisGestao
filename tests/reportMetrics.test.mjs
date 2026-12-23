import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FINAL_STATUSES,
  ARCHIVED_STATUSES,
  toLocalDayBoundsISO,
  calcularDiasUteis,
  calcularMediana,
  partitionProcessCounts,
  computeAnalystProductionTotal,
  deduplicateDeliveries
} from '../src/utils/reportMetrics.js';

test('CT-M01 (M1): partitionProcessCounts garante active + finalized + archived === total', () => {
  const procs = [
    { id: '1', current_status: 'EM_ANALISE' },
    { id: '2', current_status: 'RECEBIDO_SETOR' },
    { id: '3', current_status: 'ASSINADO' },
    { id: '4', current_status: 'FINALIZADO' },
    { id: '5', current_status: 'DISP_RETIRADA' },
    { id: '6', current_status: 'ANUENCIA_SOLO' },
    { id: '7', current_status: 'ARQUIVADO' }
  ];
  const res = partitionProcessCounts(procs);
  assert.equal(res.total, 7);
  assert.equal(res.active, 2);
  assert.equal(res.finalized, 4);
  assert.equal(res.archived, 1);
  assert.equal(res.active + res.finalized + res.archived, res.total);
  assert.ok(FINAL_STATUSES.includes('ASSINADO'));
  assert.ok(ARCHIVED_STATUSES.includes('ARQUIVADO'));
});

test('CT-M02 (M2): computeAnalystProductionTotal soma apenas producao tecnica sem dupla contagem de assinados', () => {
  const total = computeAnalystProductionTotal({
    pareceres: 21,
    anuencias: 16,
    assinaturas: 78,
    atosLicencas: 0,
    anuenciasSolo: 0,
    assinados: 80
  });
  assert.equal(total, 115);

  const comSolo = computeAnalystProductionTotal({
    pareceres: 5,
    anuencias: 2,
    assinaturas: 10,
    atosLicencas: 1,
    anuenciasSolo: 3,
    assinados: 10
  });
  assert.equal(comSolo, 21);
});

test('CT-M03 (M3): toLocalDayBoundsISO converte inicio e fim do dia local para ISO UTC exato', () => {
  const { startIso, endIso } = toLocalDayBoundsISO('2026-12-22', '2026-12-22');
  const expectedStart = new Date(2026, 11, 22, 0, 0, 0, 0).toISOString();
  const expectedEnd = new Date(2026, 11, 22, 23, 59, 59, 999).toISOString();
  assert.equal(startIso, expectedStart);
  assert.equal(endIso, expectedEnd);
});

test('CT-M04 (M5): calcularDiasUteis sem +1 artificial e respeitando fins de semana e feriados', () => {
  const feriados = new Set(['2026-12-25']);
  // Mesmo dia útil (terça 22/12 -> terça 22/12) = 0 dias úteis
  assert.equal(calcularDiasUteis(new Date(2026, 11, 22, 9, 0), new Date(2026, 11, 22, 17, 0), feriados), 0);
  // Próximo dia útil (terça 22/12 -> quarta 23/12) = 1 dia útil
  assert.equal(calcularDiasUteis(new Date(2026, 11, 22, 9, 0), new Date(2026, 11, 23, 17, 0), feriados), 1);
  // Quinta 24/12 -> Segunda 28/12 (pula feriado sex 25/12, sab 26/12, dom 27/12) = 1 dia útil
  assert.equal(calcularDiasUteis(new Date(2026, 11, 24, 9, 0), new Date(2026, 11, 28, 17, 0), feriados), 1);
});

test('CT-M05 (M5): calcularMediana para listas impares, pares e vazias', () => {
  assert.equal(calcularMediana([]), 0);
  assert.equal(calcularMediana([10, 2, 30]), 10);
  assert.equal(calcularMediana([10, 20, 30, 40]), 25);
});

test('CT-M06 (M7): deduplicateDeliveries conta 1 entrega por process_id mesmo com DISP_RETIRADA e FINALIZADO', () => {
  const movs = [
    { id: 'm1', process_id: 'p1', status: 'DISP_RETIRADA', created_by_id: 'u1' },
    { id: 'm2', process_id: 'p1', status: 'FINALIZADO', created_by_id: 'u1' },
    { id: 'm3', process_id: 'p2', status: 'FINALIZADO', created_by_id: 'u1' },
    { id: 'm4', process_id: 'p3', status: 'ENTRADA', created_by_id: 'u1' }
  ];
  const unique = deduplicateDeliveries(movs);
  assert.equal(unique.length, 2);
});
