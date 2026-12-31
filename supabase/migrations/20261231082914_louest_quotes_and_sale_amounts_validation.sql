alter table public.lp_phone_inventory add column if not exists quotes jsonb not null default '[]'::jsonb;
alter table public.lp_phone_inventory add constraint lp_phone_quotes_array check (jsonb_typeof(quotes)='array');
grant select (quotes), insert (quotes), update (quotes) on public.lp_phone_inventory to authenticated;
revoke all (quotes) on public.lp_phone_inventory from anon;
create or replace function public.lp_sales_amounts_valid(input jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare s jsonb; r jsonb; subtotal numeric; purchase numeric; complete_cost boolean; qty numeric; price numeric; cost numeric; supplied_sub numeric; supplied_total numeric; labor numeric; discount numeric; supplied_purchase numeric;
begin
 if jsonb_typeof(input) is distinct from 'array' then return false; end if;
 for s in select value from jsonb_array_elements(input) loop
  if jsonb_typeof(s->'rows') is distinct from 'array' or jsonb_array_length(s->'rows')=0 then return false; end if;
  if jsonb_typeof(s->'subtotal') is distinct from 'number' or jsonb_typeof(s->'total') is distinct from 'number' or jsonb_typeof(s->'labor') is distinct from 'number' or jsonb_typeof(s->'discount') is distinct from 'number' then return false; end if;
  supplied_sub=(s->>'subtotal')::numeric; supplied_total=(s->>'total')::numeric; labor=(s->>'labor')::numeric; discount=(s->>'discount')::numeric;
  if least(supplied_sub,supplied_total,labor,discount)<0 or greatest(supplied_sub,supplied_total,labor,discount)>9007199254740991 then return false; end if;
  subtotal=0; purchase=0; complete_cost=true;
  for r in select value from jsonb_array_elements(s->'rows') loop
   if jsonb_typeof(r->'qty') is distinct from 'number' or jsonb_typeof(r->'price') is distinct from 'number' then return false; end if;
   qty=(r->>'qty')::numeric; price=(r->>'price')::numeric;
   if qty<=0 or trunc(qty)<>qty or qty>9007199254740991 or price<0 or price>9007199254740991 then return false; end if;
   subtotal=subtotal+qty*price;
   if jsonb_typeof(r->'cost')='null' then complete_cost=false;
   elsif jsonb_typeof(r->'cost')='number' then
    cost=(r->>'cost')::numeric;
    if cost<0 or cost>9007199254740991 then return false; end if;
    purchase=purchase+qty*cost;
   else return false;
   end if;
  end loop;
  if subtotal>9007199254740991 or subtotal+labor-discount<0 or subtotal+labor-discount>9007199254740991 or abs(supplied_sub-subtotal)>0.005 or abs(supplied_total-(subtotal+labor-discount))>0.005 then return false; end if;
  if complete_cost then
   if jsonb_typeof(s->'purchase') is distinct from 'number' then return false; end if;
   supplied_purchase=(s->>'purchase')::numeric;
   if supplied_purchase<0 or supplied_purchase>9007199254740991 or purchase>9007199254740991 or abs(supplied_purchase-purchase)>0.005 then return false; end if;
  elsif jsonb_typeof(s->'purchase') is distinct from 'null' then return false;
  end if;
 end loop;
 return true;
exception when others then return false;
end;$$;
revoke execute on function public.lp_sales_amounts_valid(jsonb) from public, anon;
grant execute on function public.lp_sales_amounts_valid(jsonb) to authenticated, service_role;
alter table public.lp_phone_inventory add constraint lp_phone_sale_amounts_valid check (public.lp_sales_amounts_valid(sales));