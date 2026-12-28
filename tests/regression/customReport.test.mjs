import test from 'node:test';
import assert from 'node:assert/strict';
import { selectCustomReportMovements } from '../../src/utils/reportMetrics.js';

test('CT-REG-001 (M8): preserva 100% dos 7 processos selecionados no relatorio customizado (1 mov mais recente por processo)', () => {
  const rawMovs = [
    // Processo 1: RECEBIDO_SETOR (mais recente) após EM_ANALISE
    { id: 'm1a', process_id: 'p1', status: 'EM_ANALISE', created_by_id: 'ivan', created_at: '2026-11-01T10:00:00Z' },
    { id: 'm1b', process_id: 'p1', status: 'RECEBIDO_SETOR', created_by_id: 'protocolo', created_at: '2026-11-03T10:00:00Z' },
    // Processo 2: EM_ANALISE
    { id: 'm2', process_id: 'p2', status: 'EM_ANALISE', created_by_id: 'ivan', created_at: '2026-11-03T09:00:00Z' },
    // Processo 3: EM_ANALISE
    { id: 'm3', process_id: 'p3', status: 'EM_ANALISE', created_by_id: 'ivan', created_at: '2026-11-03T08:00:00Z' },
    // Processo 4: EM_ANALISE
    { id: 'm4', process_id: 'p4', status: 'EM_ANALISE', created_by_id: 'ivan', created_at: '2026-11-03T07:00:00Z' },
    // Processo 5: EM_ANALISE
    { id: 'm5', process_id: 'p5', status: 'EM_ANALISE', created_by_id: 'ivan', created_at: '2026-11-03T06:00:00Z' },
    // Processo 6: PARECER (mais recente) após EM_ANALISE
    { id: 'm6a', process_id: 'p6', status: 'EM_ANALISE', created_by_id: 'ivan', created_at: '2026-10-20T10:00:00Z' },
    { id: 'm6b', process_id: 'p6', status: 'PARECER', created_by_id: 'ivan', created_at: '2026-11-03T05:00:00Z' },
    // Processo 7: DEV_PROTOCOLO (mais recente) feito por outro usuário após PARECER
    { id: 'm7a', process_id: 'p7', status: 'PARECER', created_by_id: 'ivan', created_at: '2026-10-15T10:00:00Z' },
    { id: 'm7b', process_id: 'p7', status: 'DEV_PROTOCOLO', created_by_id: 'secretario', created_at: '2026-11-03T04:00:00Z' }
  ];

  const selected = selectCustomReportMovements(rawMovs);

  assert.equal(selected.length, 7);
  assert.deepEqual(
    selected.map(m => m.id),
    ['m1b', 'm2', 'm3', 'm4', 'm5', 'm6b', 'm7b']
  );
  assert.equal(selected[0].status, 'RECEBIDO_SETOR');
  assert.equal(selected[6].status, 'DEV_PROTOCOLO');
});
