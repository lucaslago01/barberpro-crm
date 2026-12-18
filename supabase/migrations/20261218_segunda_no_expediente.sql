-- Segunda-feira no expediente da barbearia (18 DEZ 2026)
--
-- Juan passou a atender as segundas.
--
-- A grade de horarios que aparece na tela vem de lib/business-hours.ts, ja
-- corrigida no commit 01c8357. Mas quem grava o agendamento e o banco, e
-- estas tres funcoes chamam public.barberpro_is_within_hours():
--
--   barberpro_create_appointment_v3 (7 argumentos, "Novo atendimento" do CRM)
--   barberpro_reschedule_appointment
--   barberpro_create_appointment    (4 argumentos, versao antiga)
--
-- Essa funcao tinha a segunda como fechada, entao o CRM mostrava a grade de
-- horarios certinha e so na hora de salvar devolvia
-- "Horario fora do funcionamento da barbearia.".
--
-- Esta migracao tira apenas o `when 1 then false` de dentro dela, para a
-- segunda cair no `else` e herdar o mesmo 09:00-20:00 de terca a sexta.
--
-- A troca e feita sobre a definicao atual (pg_get_functiondef), e nao com um
-- create or replace escrito a mao, porque assim linguagem, volatilidade e um
-- eventual security definer sao preservados sem precisar redeclara-los. Rodar
-- de novo nao faz nada.
--
-- Nao passam por barberpro_is_within_hours, e por isso nao precisaram de
-- mudanca: o /agendar publico, que usa a versao de 9 argumentos de
-- barberpro_create_appointment_v3, e os horarios fixos
-- (barberpro_create_recurring_appointment).

do $fix$
declare
  v_def text;
begin
  select pg_get_functiondef(p.oid)
    into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'barberpro_is_within_hours';

  if v_def is null then
    raise exception 'Funcao public.barberpro_is_within_hours nao encontrada.';
  end if;

  if position('when 1 then false' in v_def) = 0 then
    raise notice 'Segunda ja esta no expediente; nada a fazer.';
    return;
  end if;

  execute replace(
    v_def,
    'when 1 then false',
    '-- segunda agora segue o expediente de terca a sexta:'
  );

  raise notice 'Segunda liberada no expediente.';
end
$fix$;

-- Conferencia (esperado: true, false, false, false)
--
--   select
--     public.barberpro_is_within_hours('2026-12-21 17:30') as segunda_1730,
--     public.barberpro_is_within_hours('2026-12-21 08:00') as segunda_0800,
--     public.barberpro_is_within_hours('2026-12-20 19:00') as sabado_1900,
--     public.barberpro_is_within_hours('2026-12-27 10:00') as domingo_1000;
