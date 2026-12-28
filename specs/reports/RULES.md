# Regras de Ciência de Dados e Consistência — Relatórios e BI (`RULES.md`)

- **M1 (Definição Única de Status Finais e Arquivados):**
  - `FINAL_STATUSES`: `['ASSINADO', 'DISP_RETIRADA', 'FINALIZADO', 'ANUENCIA_SOLO']`
  - `ARCHIVED_STATUSES`: `['ARQUIVADO']`
  - Qualquer particionamento de processos deve garantir `active + finalized + archived === total`.
- **M2 (Zero Dupla Contagem em `AdvancedReports`):**
  - `Total Produção = pareceres + anuencias + assinaturas (ENC_ASSINATURA) + atosLicencas + anuenciasSolo`.
  - `Assinados no Período` (`ASSINADO`) é um indicador de conclusão da Secretaria exibido em coluna própria com subtotal em destaque, **nunca** somado ao `Total Produção` do analista.
- **M3 (Fuso Horário Local Explícito):**
  - Filtros de data (`YYYY-MM-DD`) devem ser convertidos via `toLocalDayBoundsISO(startDate, endDate)` para início `00:00:00.000` e fim `23:59:59.999` em horário local convertidos para ISO UTC, evitando deslocamento de 3h (`UTC-3`).
- **M4 (Paginação Obrigatória em `api.js`):**
  - Todas as consultas de relatórios (`armario`, `pending`, `getMovementsForProcesses`, `getAdvancedReports`, `getAdvancedReportsForProcesses`, `getProtocolReports`) devem usar paginação `.range()` em lotes de até `1000` registros (e chunking de IDs em `.in()`) para eliminar truncamento silencioso.
- **M5 (Dias Úteis Reais sem `+1` Artificial e Mediana):**
  - `calcularDiasUteis` retorna `0` quando início e fim caem no mesmo dia útil, `1` para o próximo dia útil, ignora sábados/domingos e ignora feriados em `feriadosSet`.
  - `calcularMediana` fornece medida robusta a outliers.
- **M6 (Ciclo Real e Comparativo Temporal em `PerformanceAnalytics`):**
  - `tempoTotal` mede do protocolo (`dataProtocolo`) até a conclusão (`dataConclusao`, ou hoje se em andamento).
  - Processos `ARQUIVADO` (ou com `current_status` em `FINAL_STATUSES`) são tratados como encerrados (não acumulam atraso infinito).
  - `getComparativoTemporal` compara o mês atual do **ano atual** (`d.getFullYear() === anoAtual`).
  - Gráficos Chart.js são destruídos quando o filtro retorna `0` registros e reagem a `showOnlyPinned`.
- **M7 (Integridade de Soma e Deduplicação em `ProtocolReports`):**
  - Incluir coluna `RETORNO_REQ` para que `entrada + encAnalise + devRequerente + retornoReq + entregas === total` de ações.
  - Deduplicar entregas (`DISP_RETIRADA`/`FINALIZADO`) por `process_id` via `deduplicateDeliveries`.
- **M8 (Integridade do Relatório Customizado):**
  - Quando o usuário seleciona processos manualmente (`selectedProcIds.length > 0`), **todos** os processos selecionados devem ser preservados (`1` movimento mais recente por `process_id` via `selectCustomReportMovements`), sem filtrar por `ADVANCED_REPORT_STATUSES`, sem filtrar por `created_by_id` e sem aplicar `isReopened`.

