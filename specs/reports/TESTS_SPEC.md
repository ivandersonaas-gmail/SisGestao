# Especificação de Testes (`TESTS_SPEC.md`)

## Casos de Teste Obrigatórios (`tests/reportMetrics.test.mjs`)

- **CT-M01 (M1):** `partitionProcessCounts` separa `active`, `finalized` e `archived` garantindo `active + finalized + archived === total`.
- **CT-M02 (M2):** `computeAnalystProductionTotal` soma apenas `pareceres + anuencias + assinaturas + atosLicencas + anuenciasSolo`, ignorando `assinados` para evitar dupla contagem.
- **CT-M03 (M3):** `toLocalDayBoundsISO('2026-12-22', '2026-12-22')` gera strings ISO UTC correspondentes exatamente a `2026-12-22T00:00:00.000` local e `2026-12-22T23:59:59.999` local.
- **CT-M04 (M5):** `calcularDiasUteis` retorna `0` para o mesmo dia útil, `1` para o próximo dia útil, ignora fins de semana e ignora feriados no `feriadosSet`.
- **CT-M05 (M5):** `calcularMediana` retorna mediana exata para arrays ímpares, pares e `0` para array vazio.
- **CT-M06 (M7):** `deduplicateDeliveries` conta apenas `1` entrega por `process_id` quando um mesmo processo possui `DISP_RETIRADA` e `FINALIZADO` no mesmo período.
- **CT-REG-001 (M8 — `tests/regression/customReport.test.mjs`):** `selectCustomReportMovements` preserva 100% dos 7 processos selecionados (incluindo `EM_ANALISE`, `RECEBIDO_SETOR`, `DEV_PROTOCOLO`, `PARECER` e outros autores), mantendo exatamente o movimento mais recente de cada `process_id` ordenado por `created_at` decrescente.

