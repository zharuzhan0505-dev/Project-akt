-- ХИМБАЗА: Supabase SQL Editor ішіне толық көшіріп орындаңыз.
-- Бұл схема жеке дерек жинамайды. Тек алдын ала бекітілген сауалнама таңдауы
-- және PubChem іздеуінің техникалық нәтижелері сақталады.

create table if not exists public.survey_votes (
  id bigint generated always as identity primary key,
  choice text not null check (choice in ('Теория', 'PubChem іздеуі', 'Салыстыру кестесі', 'Жоба әдістемесі')),
  created_at timestamptz not null default now()
);

create table if not exists public.chemical_searches (
  id bigint generated always as identity primary key,
  compound_name text not null check (compound_name in ('Water', 'Glucose', 'Sodium chloride', 'Citric acid')),
  cid integer,
  molecular_formula text,
  molecular_weight numeric,
  created_at timestamptz not null default now()
);

alter table public.survey_votes enable row level security;
alter table public.chemical_searches enable row level security;

grant insert on public.survey_votes to anon;
grant insert on public.chemical_searches to anon;

drop policy if exists "Anonymous can submit fixed survey choices" on public.survey_votes;
create policy "Anonymous can submit fixed survey choices"
  on public.survey_votes for insert to anon
  with check (choice in ('Теория', 'PubChem іздеуі', 'Салыстыру кестесі', 'Жоба әдістемесі'));

drop policy if exists "Anonymous can save allowed chemical searches" on public.chemical_searches;
create policy "Anonymous can save allowed chemical searches"
  on public.chemical_searches for insert to anon
  with check (compound_name in ('Water', 'Glucose', 'Sodium chloride', 'Citric acid'));

-- Қоғамға тек жинақталған дауыс саны көрінеді; жеке жазбалар ашылмайды.
create or replace view public.survey_summary as
  select choice, count(*)::integer as votes
  from public.survey_votes
  group by choice;

grant select on public.survey_summary to anon;
