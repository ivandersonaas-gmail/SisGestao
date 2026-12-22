export const DEFAULT_ARMARIOS = [
  {
    id: 'residencial',
    name: 'Armário Residencial',
    description: 'Projetos residenciais unifamiliares, multifamiliares, habite-se, reformas, ampliações, demolições e levantamentos',
    color: '#0F6E56',
    sort_order: 1,
    active: true
  },
  {
    id: 'comercial_urbanismo',
    name: 'Armário Comercial e Urbanismo',
    description: 'Projetos comerciais, acima de 400m², loteamentos, condomínios, desmembramentos, remembramentos, retificações e demais licenciamentos',
    color: '#185FA5',
    sort_order: 2,
    active: true
  }
];

const RESIDENTIAL_EXACT_TYPES = new Set([
  'licença para construção',
  'habite-se',
  'alteração de tit. e/ou projeto aprovado',
  'alteração de tit. e/ou projeto aprovado com habite-se',
  'demolição',
  'reforma e ampliação',
  'levantamento cadastral',
  'empreendimento multifamiliar'
]);

/**
 * Classifica o tipo de processo pela heurística padrão de negócio:
 * - Projetos residenciais / edificações não comerciais -> 'residencial'
 * - Comercial, acima de 400m², loteamentos, condomínios, parcelamentos e demais -> 'comercial_urbanismo'
 */
export function classifyTypeHeuristic(typeName) {
  const normalized = String(typeName || '').trim().toLowerCase();
  if (!normalized) return 'comercial_urbanismo';

  if (
    normalized.includes('comercial') ||
    normalized.includes('400m') ||
    normalized.includes('loteamento') ||
    normalized.includes('condom') ||
    normalized.includes('desmembramento') ||
    normalized.includes('remembramento') ||
    normalized.includes('retifica') ||
    normalized.includes('anuência') ||
    normalized.includes('anuencia') ||
    normalized.includes('antena') ||
    normalized.includes('lançamento') ||
    normalized.includes('lancamento') ||
    normalized.includes('ato de aprovação') ||
    normalized.includes('ato de aprovacao') ||
    normalized.includes('tvo') ||
    normalized.includes('drenagem')
  ) {
    return 'comercial_urbanismo';
  }

  if (RESIDENTIAL_EXACT_TYPES.has(normalized)) {
    return 'residencial';
  }

  return 'comercial_urbanismo';
}

/**
 * Resolve o ID do armário de um processo seguindo a precedência estrita:
 * 1. armario_id explícito no processo (se ativo)
 * 2. default_armario_id configurado em process_types (se ativo)
 * 3. Heurística por nome do tipo (se existir nos armários ativos)
 * 4. Primeiro armário ativo como fallback seguro
 */
export function resolveProcessArmarioId(proc, armarios = DEFAULT_ARMARIOS, processTypes = []) {
  const activeArmarios = (Array.isArray(armarios) && armarios.length > 0 ? armarios : DEFAULT_ARMARIOS)
    .filter(a => a && a.active !== false);
  const safeArmarios = activeArmarios.length > 0 ? activeArmarios : DEFAULT_ARMARIOS;
  const activeIds = new Set(safeArmarios.map(a => a.id));

  if (proc?.armario_id && activeIds.has(proc.armario_id)) {
    return proc.armario_id;
  }

  if (Array.isArray(processTypes) && proc?.type) {
    const matchedType = processTypes.find(t => t?.name === proc.type);
    if (matchedType?.default_armario_id && activeIds.has(matchedType.default_armario_id)) {
      return matchedType.default_armario_id;
    }
  }

  const heuristicId = classifyTypeHeuristic(proc?.type);
  if (activeIds.has(heuristicId)) {
    return heuristicId;
  }

  return safeArmarios[0].id;
}

/**
 * Verifica se o processo está parado no armário há mais de `thresholdDays` dias,
 * usando `updated_at` (data em que entrou no armário) ou `created_at` como fallback.
 */
export function isStaleInArmario(proc, referenceDate = new Date(), thresholdDays = 30) {
  const rawDate = proc?.updated_at || proc?.created_at;
  if (!rawDate) return { isStale: false, days: 0 };

  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return { isStale: false, days: 0 };

  const diffMs = referenceDate.getTime() - parsed.getTime();
  const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  return { isStale: days > thresholdDays, days };
}

/**
 * Agrupa uma lista de processos pelos armários ativos garantindo conservação exata da contagem.
 */
export function groupProcessesByArmario(processes = [], armarios = DEFAULT_ARMARIOS, processTypes = []) {
  const safeProcs = Array.isArray(processes) ? processes : [];
  const activeArmarios = (Array.isArray(armarios) && armarios.length > 0 ? armarios : DEFAULT_ARMARIOS)
    .filter(a => a && a.active !== false);
  const safeArmarios = activeArmarios.length > 0 ? activeArmarios : DEFAULT_ARMARIOS;

  const byArmario = {};
  const counts = {};
  for (const arm of safeArmarios) {
    byArmario[arm.id] = [];
    counts[arm.id] = 0;
  }

  for (const proc of safeProcs) {
    const armId = resolveProcessArmarioId(proc, safeArmarios, processTypes);
    if (!byArmario[armId]) {
      byArmario[armId] = [];
      counts[armId] = 0;
    }
    byArmario[armId].push(proc);
    counts[armId] += 1;
  }

  return {
    byArmario,
    counts,
    total: safeProcs.length
  };
}
