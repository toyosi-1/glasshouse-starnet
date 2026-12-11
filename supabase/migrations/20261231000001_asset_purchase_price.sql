-- Asset lifecycle analytics: purchase price baseline for repair-spend %.
alter table public.assets
  add column if not exists purchase_price numeric(14,2) check (purchase_price is null or purchase_price >= 0);
