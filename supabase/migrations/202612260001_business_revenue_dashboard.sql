-- AthletiQ Business Revenue Dashboard
-- All money is stored as exact INR numeric values. Payment rows are written by trusted
-- server-side payment/webhook code; the browser can only read them as an admin.

create table if not exists public.athletiq_membership_plans (
  id uuid primary key default gen_random_uuid(),
  plan_key text not null unique,
  plan_name text not null,
  audience text not null check (audience in ('academy','coach','venue_business')),
  amount numeric(12,2) not null check (amount >= 0),
  billing_interval text not null default 'month' check (billing_interval in ('month','year')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.athletiq_membership_plans (plan_key, plan_name, audience, amount)
values
  ('academy_monthly','Academy','academy',999.00),
  ('coach_monthly','Coach','coach',299.00),
  ('venue_business_monthly','Venue / Business','venue_business',1499.00)
on conflict (plan_key) do nothing;

create table if not exists public.athletiq_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  plan_id uuid not null references public.athletiq_membership_plans(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','active','past_due','cancelled','expired')),
  started_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancelled_at timestamptz,
  provider text,
  provider_customer_id text,
  provider_subscription_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.athletiq_financial_transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_type text not null check (transaction_type in ('membership','tournament_registration','platform_commission','refund')),
  status text not null default 'pending' check (status in ('pending','succeeded','failed','refunded','partially_refunded')),
  payer_id uuid references public.profiles(id) on delete set null,
  organizer_id uuid references public.profiles(id) on delete set null,
  membership_id uuid references public.athletiq_memberships(id) on delete set null,
  tournament_id uuid references public.tournaments(id) on delete set null,
  registration_id uuid references public.tournament_registrations(id) on delete set null,
  currency text not null default 'INR' check (currency = 'INR'),
  gross_amount numeric(12,2) not null check (gross_amount >= 0),
  platform_commission_rate numeric(5,2) not null default 0 check (platform_commission_rate between 0 and 100),
  platform_commission_amount numeric(12,2) not null default 0 check (platform_commission_amount >= 0),
  organizer_amount numeric(12,2) not null default 0 check (organizer_amount >= 0),
  refunded_amount numeric(12,2) not null default 0 check (refunded_amount >= 0 and refunded_amount <= gross_amount),
  provider text,
  provider_payment_id text,
  provider_order_id text,
  description text,
  metadata jsonb not null default '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint athletiq_financial_transaction_source_check check (
    (transaction_type = 'membership' and membership_id is not null)
    or (transaction_type = 'tournament_registration' and registration_id is not null)
    or (transaction_type in ('platform_commission','refund'))
  )
);
create unique index if not exists athletiq_financial_provider_payment_uidx
  on public.athletiq_financial_transactions(provider, provider_payment_id)
  where provider_payment_id is not null;
create index if not exists athletiq_financial_paid_at_idx
  on public.athletiq_financial_transactions(paid_at desc)
  where status in ('succeeded','partially_refunded','refunded');
create index if not exists athletiq_financial_type_status_idx
  on public.athletiq_financial_transactions(transaction_type,status);

create table if not exists public.athletiq_organizer_payouts (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete restrict,
  tournament_id uuid references public.tournaments(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending','processing','paid','failed','cancelled')),
  provider text,
  provider_payout_id text unique,
  reference_note text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.athletiq_revenue_settings (
  id boolean primary key default true check (id),
  tournament_commission_rate numeric(5,2) not null default 5.00
    check (tournament_commission_rate between 0 and 100),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.athletiq_revenue_settings (id, tournament_commission_rate)
values (true, 5.00)
on conflict (id) do nothing;

-- Admin check uses the protected role column in profiles, never user-editable metadata.
create or replace function public.is_athletiq_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

alter table public.athletiq_membership_plans enable row level security;
alter table public.athletiq_memberships enable row level security;
alter table public.athletiq_financial_transactions enable row level security;
alter table public.athletiq_organizer_payouts enable row level security;
alter table public.athletiq_revenue_settings enable row level security;

drop policy if exists "Active membership plans are visible" on public.athletiq_membership_plans;
create policy "Active membership plans are visible"
on public.athletiq_membership_plans for select to anon, authenticated
using (is_active or (select public.is_athletiq_admin()));
drop policy if exists "Admins manage membership plans" on public.athletiq_membership_plans;
create policy "Admins manage membership plans"
on public.athletiq_membership_plans for all to authenticated
using ((select public.is_athletiq_admin()))
with check ((select public.is_athletiq_admin()));

drop policy if exists "Members and admins read memberships" on public.athletiq_memberships;
create policy "Members and admins read memberships"
on public.athletiq_memberships for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_athletiq_admin()));

drop policy if exists "Admins read financial transactions" on public.athletiq_financial_transactions;
create policy "Admins read financial transactions"
on public.athletiq_financial_transactions for select to authenticated
using ((select public.is_athletiq_admin()));

drop policy if exists "Admins read organizer payouts" on public.athletiq_organizer_payouts;
create policy "Admins read organizer payouts"
on public.athletiq_organizer_payouts for select to authenticated
using ((select public.is_athletiq_admin()));

drop policy if exists "Admins read revenue settings" on public.athletiq_revenue_settings;
create policy "Admins read revenue settings"
on public.athletiq_revenue_settings for select to authenticated
using ((select public.is_athletiq_admin()));
drop policy if exists "Admins update revenue settings" on public.athletiq_revenue_settings;
create policy "Admins update revenue settings"
on public.athletiq_revenue_settings for update to authenticated
using ((select public.is_athletiq_admin()))
with check ((select public.is_athletiq_admin()));

-- Explicit grants are required on projects where public-schema tables are not
-- automatically exposed through the Data API. RLS remains the row-level boundary.
grant select on public.athletiq_membership_plans to anon, authenticated;
grant select, insert, update, delete on public.athletiq_membership_plans to authenticated;
grant select on public.athletiq_memberships to authenticated;
grant select on public.athletiq_financial_transactions to authenticated;
grant select on public.athletiq_organizer_payouts to authenticated;
grant select, update on public.athletiq_revenue_settings to authenticated;

-- Payment rows and memberships are deliberately not writable by browser clients.
revoke insert, update, delete on public.athletiq_memberships from anon, authenticated;
revoke insert, update, delete on public.athletiq_financial_transactions from anon, authenticated;
revoke insert, update, delete on public.athletiq_organizer_payouts from anon, authenticated;


-- Hybrid tournament collection model:
-- organizers choose whether AthletiQ or the organizer collects each tournament's
-- registration fees. The choice and fee are stored on the tournament; trusted
-- payment processing snapshots the mode/rate into each ledger entry.
alter table public.tournaments
  add column if not exists registration_fee numeric(12,2) not null default 0
    check (registration_fee >= 0),
  add column if not exists payment_collection_mode text not null default 'athletiq'
    check (payment_collection_mode in ('athletiq','direct'));

alter table public.athletiq_financial_transactions
  add column if not exists collection_mode text
    check (collection_mode in ('athletiq','direct')),
  add column if not exists payment_channel text
    check (payment_channel in ('gateway','upi','cash','bank_transfer','other'));

-- When the organizer collects directly, AthletiQ does not treat the player's
-- payment as platform revenue. A separate obligation tracks the platform
-- commission that the organizer owes, created only after payment verification.
create table if not exists public.athletiq_commission_obligations (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete restrict,
  tournament_id uuid not null references public.tournaments(id) on delete restrict,
  registration_id uuid not null unique references public.tournament_registrations(id) on delete restrict,
  registration_gross_amount numeric(12,2) not null check (registration_gross_amount >= 0),
  commission_rate numeric(5,2) not null check (commission_rate between 0 and 100),
  commission_amount numeric(12,2) not null check (commission_amount >= 0),
  status text not null default 'due' check (status in ('due','settled','waived')),
  due_at timestamptz,
  settled_at timestamptz,
  settlement_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists athletiq_commission_obligations_organizer_status_idx
  on public.athletiq_commission_obligations(organizer_id,status);

alter table public.athletiq_commission_obligations enable row level security;
drop policy if exists "Organizers and admins read commission obligations" on public.athletiq_commission_obligations;
create policy "Organizers and admins read commission obligations"
on public.athletiq_commission_obligations for select to authenticated
using (organizer_id = (select auth.uid()) or (select public.is_athletiq_admin()));

grant select on public.athletiq_commission_obligations to authenticated;
revoke insert, update, delete on public.athletiq_commission_obligations from anon, authenticated;
