-- Migration: Duração customizada por agendamento + fechamento de comanda
-- Rodar no SQL Editor do Supabase (database.devlucaslago.com)

-- 1. Coluna para override de duração individual (não muda o padrão do serviço)
ALTER TABLE barberpro_appointments
  ADD COLUMN IF NOT EXISTS duration_override INTEGER DEFAULT NULL;

COMMENT ON COLUMN barberpro_appointments.duration_override IS
  'Duração em minutos só para este agendamento. NULL = usa a duração padrão do serviço.';

-- 2. Coluna para guardar o serviço final (quando o barbeiro troca na hora de fechar)
ALTER TABLE barberpro_appointments
  ADD COLUMN IF NOT EXISTS final_service_id UUID DEFAULT NULL
  REFERENCES barberpro_services(id);

COMMENT ON COLUMN barberpro_appointments.final_service_id IS
  'Serviço efetivamente realizado (quando diferente do agendado). NULL = usou o serviço original.';

-- 3. Coluna para guardar o addon final
ALTER TABLE barberpro_appointments
  ADD COLUMN IF NOT EXISTS final_addon_service_id UUID DEFAULT NULL
  REFERENCES barberpro_services(id);

COMMENT ON COLUMN barberpro_appointments.final_addon_service_id IS
  'Addon efetivamente realizado. NULL = manteve o addon original (ou nenhum).';

-- 4. Flag para saber se o addon foi removido (diferenciar "sem addon" de "manteve o original")
ALTER TABLE barberpro_appointments
  ADD COLUMN IF NOT EXISTS addon_removed BOOLEAN DEFAULT FALSE;

COMMENT ON COLUMN barberpro_appointments.addon_removed IS
  'True quando o barbeiro removeu o addon na hora de fechar a comanda.';

-- 5. Atualizar a RPC barberpro_booked_times para considerar duration_override
-- (Se existir, substitui; se não existir, cria)
CREATE OR REPLACE FUNCTION barberpro_booked_times(p_day DATE)
RETURNS TABLE(slot TEXT) AS $$
  SELECT TO_CHAR(t, 'HH24:MI') AS slot
  FROM (
    SELECT
      a.time AS start_time,
      COALESCE(a.duration_override, sv.duration) AS dur
    FROM barberpro_appointments a
    JOIN barberpro_services sv ON sv.id = a.service_id
    WHERE a.time::date = p_day
      AND a.status NOT IN ('cancelado', 'faltou')
  ) apt,
  LATERAL generate_series(
    apt.start_time,
    apt.start_time + (apt.dur - 1) * INTERVAL '1 minute',
    INTERVAL '30 minutes'
  ) AS t

  UNION

  SELECT TO_CHAR(s, 'HH24:MI')
  FROM barberpro_blocks b,
       generate_series(
         b.day::timestamp + b.start_time,
         b.day::timestamp + b.end_time - INTERVAL '30 minutes',
         INTERVAL '30 minutes'
       ) s
  WHERE b.day = p_day
$$ LANGUAGE sql STABLE;
