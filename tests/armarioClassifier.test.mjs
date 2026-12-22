import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ARMARIOS,
  classifyTypeHeuristic,
  resolveProcessArmarioId,
  isStaleInArmario,
  groupProcessesByArmario
} from '../src/utils/armarioClassifier.js';

const PROCESS_TYPES_MOCK = [
  { id: '1', name: 'Licença para Construção', default_armario_id: 'residencial' },
  { id: '2', name: 'Licença para Construção - Comercial', default_armario_id: 'comercial_urbanismo' },
  { id: '3', name: 'Retificação Territorial', default_armario_id: null }
];

test('CT-001 (R1): classifica tipos residenciais e correlatos como residencial', () => {
  const residenciais = [
    'Licença para Construção',
    'Habite-se',
    'Alteração de Tit. e/ou Projeto Aprovado',
    'Alteração de Tit. e/ou Projeto Aprovado com Habite-se',
    'Demolição',
    'Reforma e Ampliação',
    'Levantamento Cadastral',
    'Empreendimento Multifamiliar'
  ];

  for (const tipo of residenciais) {
    assert.equal(classifyTypeHeuristic(tipo), 'residencial', `Esperado residencial para: ${tipo}`);
  }
});

test('CT-002 (R2): classifica tipos comerciais, loteamentos e urbanismo como comercial_urbanismo', () => {
  const comerciaisEOutros = [
    'Licença para Construção - Comercial',
    'Habite-se - Comercial',
    'Reforma e Ampliação - Comercial',
    'Levantamento Cadastral - Comercial',
    'Licença para Construção - Acima de 400m²',
    'Licença para Implantação de Loteamento e Condomínio',
    'Licença para Implantação de Loteamento',
    'Licença de Implantação de Condomínio de Lotes',
    'Desmembramento',
    'Remembramento',
    'Retificação Territorial',
    'Anuência de Uso de Solo',
    'Antenas',
    'Lançamento de Área em Perímetro Urbano',
    'Ato de Aprovação',
    '2º Ato de Aprovação',
    'TVO - TERMO DE VISTORIA DE OBRA',
    'Licença Construção Drenagem',
    'Outro'
  ];

  for (const tipo of comerciaisEOutros) {
    assert.equal(classifyTypeHeuristic(tipo), 'comercial_urbanismo', `Esperado comercial_urbanismo para: ${tipo}`);
  }
});

test('CT-003 (R3): armario_id explícito no processo prevalece sobre o tipo', () => {
  const proc = {
    id: 'p1',
    type: 'Licença para Construção',
    armario_id: 'comercial_urbanismo'
  };
  const resolved = resolveProcessArmarioId(proc, DEFAULT_ARMARIOS, PROCESS_TYPES_MOCK);
  assert.equal(resolved, 'comercial_urbanismo');
});

test('CT-004 (R3): respeita default_armario_id do tipo e cai para heurística/fallback quando ausente', () => {
  const customTypes = [
    { id: '10', name: 'Demolição', default_armario_id: 'comercial_urbanismo' }
  ];
  assert.equal(
    resolveProcessArmarioId({ type: 'Demolição', armario_id: null }, DEFAULT_ARMARIOS, customTypes),
    'comercial_urbanismo'
  );
  assert.equal(
    resolveProcessArmarioId({ type: 'Retificação Territorial', armario_id: 'inexistente' }, DEFAULT_ARMARIOS, PROCESS_TYPES_MOCK),
    'comercial_urbanismo'
  );
  assert.equal(
    resolveProcessArmarioId({ type: 'Tipo Desconhecido', armario_id: null }, [{ id: 'custom_1', name: 'Custom', active: true }], []),
    'custom_1'
  );
});

test('CT-005 (R4): detecta processos parados no armário há mais de 30 dias', () => {
  const ref = new Date('2026-12-22T12:00:00Z');
  const stale = isStaleInArmario({ updated_at: '2026-10-15T10:00:00Z', created_at: '2026-10-01T10:00:00Z' }, ref, 30);
  const fresh = isStaleInArmario({ updated_at: '2026-12-10T10:00:00Z', created_at: '2026-05-01T10:00:00Z' }, ref, 30);
  const invalid = isStaleInArmario({}, ref, 30);

  assert.equal(stale.isStale, true);
  assert.ok(stale.days > 30);
  assert.equal(fresh.isStale, false);
  assert.equal(invalid.isStale, false);
});

test('CT-006 (R5): soma das contagens agrupadas por armário é estritamente igual ao total', () => {
  const procs = [
    { id: '1', type: 'Licença para Construção', armario_id: null },
    { id: '2', type: 'Habite-se', armario_id: null },
    { id: '3', type: 'Licença para Construção - Comercial', armario_id: null },
    { id: '4', type: 'Retificação Territorial', armario_id: null },
    { id: '5', type: 'Licença para Construção', armario_id: 'comercial_urbanismo' }
  ];

  const { counts, total, byArmario } = groupProcessesByArmario(procs, DEFAULT_ARMARIOS, PROCESS_TYPES_MOCK);
  const soma = Object.values(counts).reduce((acc, n) => acc + n, 0);

  assert.equal(total, procs.length);
  assert.equal(soma, procs.length);
  assert.equal(counts.residencial, 2);
  assert.equal(counts.comercial_urbanismo, 3);
  assert.equal(byArmario.residencial.length, 2);
  assert.equal(byArmario.comercial_urbanismo.length, 3);
});

test('CT-007 (R7): degrada graciosamente com listas vazias ou nulas', () => {
  const { counts, total } = groupProcessesByArmario([{ id: '1', type: 'Habite-se' }], null, null);
  assert.equal(total, 1);
  assert.equal(counts.residencial, 1);
});
