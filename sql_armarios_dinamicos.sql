-- ==============================================================================
-- Migração Aditiva: Armários Dinâmicos e Classificação por Tipo
-- Segura e idempotente (IF NOT EXISTS / ON CONFLICT DO NOTHING).
-- NÃO altera processes_view nem remove nenhuma coluna existente.
-- ==============================================================================

-- 1. Tabela de armários dinâmicos e renomeáveis
CREATE TABLE IF NOT EXISTS public.armarios (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text DEFAULT '',
  color text DEFAULT '#185FA5',
  sort_order integer DEFAULT 1,
  active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.armarios ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'armarios' AND policyname = 'Permitir leitura e escrita para anon e authenticated em armarios'
  ) THEN
    CREATE POLICY "Permitir leitura e escrita para anon e authenticated em armarios"
    ON public.armarios
    FOR ALL
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);
  END IF;
END $$;

GRANT ALL ON TABLE public.armarios TO anon, authenticated;

-- 2. Carga inicial dos 2 armários padrão (nomes editáveis pelo sistema)
INSERT INTO public.armarios (id, name, description, color, sort_order, active)
VALUES
  (
    'residencial',
    'Armário Residencial',
    'Projetos residenciais unifamiliares, multifamiliares, habite-se, reformas, ampliações, demolições e levantamentos',
    '#0F6E56',
    1,
    true
  ),
  (
    'comercial_urbanismo',
    'Armário Comercial e Urbanismo',
    'Projetos comerciais, acima de 400m², loteamentos, condomínios, desmembramentos, remembramentos, retificações e demais licenciamentos',
    '#185FA5',
    2,
    true
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Coluna aditiva em process_types para vincular armário padrão por tipo
ALTER TABLE public.process_types
  ADD COLUMN IF NOT EXISTS default_armario_id text REFERENCES public.armarios(id);

-- Classificação inicial (apenas onde default_armario_id ainda for NULL)
UPDATE public.process_types
SET default_armario_id = 'residencial'
WHERE default_armario_id IS NULL
  AND name IN (
    'Licença para Construção',
    'Habite-se',
    'Alteração de Tit. e/ou Projeto Aprovado',
    'Alteração de Tit. e/ou Projeto Aprovado com Habite-se',
    'Demolição',
    'Reforma e Ampliação',
    'Levantamento Cadastral',
    'Empreendimento Multifamiliar'
  );

UPDATE public.process_types
SET default_armario_id = 'comercial_urbanismo'
WHERE default_armario_id IS NULL;

-- 4. Coluna aditiva em processes para registrar transferências manuais entre armários
ALTER TABLE public.processes
  ADD COLUMN IF NOT EXISTS armario_id text REFERENCES public.armarios(id);

CREATE INDEX IF NOT EXISTS idx_processes_armario_id ON public.processes(armario_id);

-- ==============================================================================
-- AUDITORIA OPCIONAL (somente leitura — descomente para consultar no SQL Editor):
-- Lista processos que estão em RECEBIDO_SETOR mas mantiveram assigned_to preenchido:
--
-- SELECT id, protocol, type, requester, assigned_to, updated_at
-- FROM public.processes
-- WHERE current_status = 'RECEBIDO_SETOR' AND assigned_to IS NOT NULL
-- ORDER BY updated_at DESC;
-- ==============================================================================
