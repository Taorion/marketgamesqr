-- All free programs can create any supported activation; retain atomic two-slot capacity.
create or replace function public.qori_free_activation_capacity() returns trigger
language plpgsql set search_path='' as $$
declare plan text; demo boolean;
begin
 if tg_op='UPDATE' and new.company_id=old.company_id and (new.status<>'active' or old.status='active') then return new; end if;
 select plan_code,is_seller_demo into plan,demo from public.businesses where id=new.company_id for update;
 if coalesce(demo,false) or plan not in ('PENSE_EN_TI','SELLOS_GRATIS','ACTIVACIONES_GRATIS','UN_REGALO_PERSONAL') then return new; end if;
 if new.status='active' and (select count(*) from public.interactive_activations where company_id=new.company_id and status='active' and id<>new.id)>=2 then
  raise exception using errcode='P0001',message='Programa gratuito: máximo 2 activaciones activas a la vez. Pausa una para activar otra.';
 end if;
 return new;
end $$;
revoke all on function public.qori_free_activation_capacity() from public;
