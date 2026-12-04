-- Align the original demo catalog with the one-professional public booking flow.
-- Only touch unchanged demo identities; never overwrite a customized professional.
update public.professionals
set name = 'Samantha', initials = 'S', active = true,
    service_ids = array(select distinct unnest(service_ids || array['svc-piedras-calientes', 'svc-masaje-reductivo']) order by 1)
where id = 'pro-1' and name = 'Valeria Soto';

update public.professionals
set active = false
where id = 'pro-2' and name = 'Camila Ríos';

update public.services
set professional_ids = array_append(professional_ids, 'pro-1')
where id in ('svc-piedras-calientes', 'svc-masaje-reductivo')
  and exists (select 1 from public.professionals where id = 'pro-1' and name = 'Samantha')
  and not ('pro-1' = any(professional_ids));
