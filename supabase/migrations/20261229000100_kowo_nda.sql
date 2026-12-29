begin;
-- Separate tables; no access from mobile or anonymous PostgREST clients.
create table public.kowo_nda_requests (
  id uuid primary key default gen_random_uuid(),
  session_hash text unique not null,
  email text not null, name text not null, organisation text not null, position text not null,
  reason text not null, resource text not null, language text not null,
  agreement_path text not null, resource_path text not null,
  consent_text text not null,
  created_at timestamptz not null default now(),
  otp_hash text, otp_expires timestamptz not null default now() + interval '10 minutes',
  attempts integer not null default 0,
  verified_at timestamptz, signed_at timestamptz,
  review_hash text unique, decision text check (decision in ('approved','rejected')),
  decided_at timestamptz, access_expires timestamptz,
  grant_hash text unique,
  constraint kowo_nda_resource check (resource in ('compliance-pack','payment-infrastructure','partnership-brief')),
  constraint kowo_nda_language check (language in ('fr','en'))
);
create index kowo_nda_email_time on public.kowo_nda_requests(email, created_at);
create table public.kowo_nda_rate (
  id bigint generated always as identity primary key,
  source_hash text not null, created_at timestamptz default now()
);
create index kowo_nda_rate_time on public.kowo_nda_rate(source_hash, created_at);
create table public.kowo_nda_outbox (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.kowo_nda_requests(id) on delete cascade,
  kind text not null,
  recipient text, subject text, body text,
  state text not null default 'pending' check (state in ('pending','sending','sent','review')),
  attempts integer not null default 0,
  next_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(request_id, kind)
);
create index kowo_nda_outbox_ready on public.kowo_nda_outbox(state,next_at);
alter table public.kowo_nda_requests enable row level security;
alter table public.kowo_nda_rate enable row level security;
alter table public.kowo_nda_outbox enable row level security;
revoke all on public.kowo_nda_requests, public.kowo_nda_rate, public.kowo_nda_outbox from public, anon, authenticated;
grant select,insert,update,delete on public.kowo_nda_requests, public.kowo_nda_rate, public.kowo_nda_outbox to service_role;
grant usage,select on sequence public.kowo_nda_rate_id_seq to service_role;

create function public.kowo_nda_transition(p_action text, p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  r public.kowo_nda_requests%rowtype;
  m public.kowo_nda_outbox%rowtype;
  n timestamptz := now();
  msg jsonb;
  response jsonb;
begin
  if p_action = 'start' then
    -- Serialize the small public request workload for reliable global/email/IP limits.
    perform pg_advisory_xact_lock(743820115);
    delete from public.kowo_nda_rate where created_at < n - interval '1 day';
    if (select count(*) from public.kowo_nda_rate where created_at > n - interval '1 hour') >= 60
      or (select count(*) from public.kowo_nda_rate where source_hash = p->>'source_hash' and created_at > n - interval '1 hour') >= 10
      or (select count(*) from public.kowo_nda_requests where email = p->>'email' and created_at > n - interval '1 hour') >= 3 then
      return jsonb_build_object('error','rate_limited');
    end if;
    insert into public.kowo_nda_rate(source_hash) values (p->>'source_hash');
    insert into public.kowo_nda_requests(session_hash,email,name,organisation,position,reason,resource,language,agreement_path,resource_path,consent_text,otp_hash)
    values(p->>'session_hash',p->>'email',p->>'name',p->>'organisation',p->>'position',p->>'reason',p->>'resource',p->>'language',p->>'agreement_path',p->>'resource_path',p->>'consent_text',p->>'otp_hash') returning * into r;
    msg := p->'message';
    insert into public.kowo_nda_outbox(request_id,kind,recipient,subject,body) values(r.id,'otp',msg->>'to',msg->>'subject',msg->>'body');
    return jsonb_build_object('id',r.id,'status','pending');
  end if;
  if p_action = 'claim' then
    update public.kowo_nda_outbox set state='review',updated_at=n where state='sending' and updated_at < n - interval '3 minutes';
    -- Expired verification codes are never dispatched or retained in notification bodies.
    delete from public.kowo_nda_requests where signed_at is null and created_at < n - interval '1 day';
    update public.kowo_nda_outbox o set state='review',recipient=null,subject=null,body=null,updated_at=n
      from public.kowo_nda_requests q where o.request_id=q.id and o.kind='otp' and o.state in ('pending','review') and q.otp_expires <= n;
    select * into m from public.kowo_nda_outbox where state='pending' and next_at<=n
      and (p->>'id' is null or request_id=(p->>'id')::uuid)
      order by next_at,id limit 1 for update skip locked;
    if not found then return 'null'::jsonb; end if;
    update public.kowo_nda_outbox set state='sending',attempts=attempts+1,updated_at=n where id=m.id returning * into m;
    return to_jsonb(m);
  end if;
  if p_action = 'mail_result' then
    update public.kowo_nda_outbox set state=case when p->>'result'='sent' then 'sent' when p->>'result'='retry' and attempts<6 then 'pending' else 'review' end,
      next_at=n+make_interval(mins=>least(60, power(2,attempts)::integer)),updated_at=n,
      recipient=case when p->>'result'='sent' then null else recipient end,
      subject=case when p->>'result'='sent' then null else subject end,
      body=case when p->>'result'='sent' then null else body end
      where id=(p->>'id')::uuid and state='sending' and attempts=(p->>'attempts')::int;
    return jsonb_build_object('ok',true);
  end if;
  if p_action in ('review','decide') then
    select * into r from public.kowo_nda_requests where review_hash=p->>'hash' and signed_at is not null for update;
  elsif p_action in ('status','document','copy') then
    select * into r from public.kowo_nda_requests where session_hash=p->>'hash' or grant_hash=p->>'hash' for update;
  else
    select * into r from public.kowo_nda_requests where session_hash=p->>'hash' for update;
  end if;
  if not found then return jsonb_build_object('error','session_not_found'); end if;
  if r.grant_hash=p->>'hash' and (r.access_expires is null or r.access_expires<=n) then return jsonb_build_object('error','session_expired'); end if;
  if p_action in ('review','decide') then
    if r.signed_at < n - interval '30 days' then return jsonb_build_object('error','session_expired'); end if;
    if p_action='review' or r.decision is not null then return to_jsonb(r) - array['session_hash','grant_hash','review_hash','otp_hash']; end if;
    if p->>'decision' not in ('approved','rejected') then return jsonb_build_object('error','invalid_details'); end if;
    update public.kowo_nda_requests set decision=p->>'decision',decided_at=n,
      access_expires=case when p->>'decision'='approved' then n+interval '24 hours' else null end,
      grant_hash=case when p->>'decision'='approved' then p->>'grant_hash' else null end where id=r.id returning * into r;
    msg := p->'message';
    insert into public.kowo_nda_outbox(request_id,kind,recipient,subject,body) values(r.id,'decision',r.email,msg->>'subject',msg->>'body');
    return to_jsonb(r) - array['session_hash','grant_hash','review_hash','otp_hash'];
  end if;
  if r.signed_at is not null and r.decision is null and r.signed_at < n - interval '30 days' then return jsonb_build_object('error','session_expired'); end if;
  if r.signed_at is null and r.created_at < n - interval '1 hour' then return jsonb_build_object('error','session_expired'); end if;
  if p_action='status' and r.verified_at is null and (r.otp_expires<=n or r.attempts>=5) then return jsonb_build_object('error','session_expired'); end if;
  if p_action='verify' and r.verified_at is null then
    if r.otp_expires<=n or r.attempts>=5 or r.otp_hash is null then return jsonb_build_object('error','session_expired'); end if;
    if r.otp_hash <> p->>'otp_hash' then
      update public.kowo_nda_requests set attempts=attempts+1 where id=r.id;
      return jsonb_build_object('error',case when r.attempts+1>=5 then 'session_expired' else 'invalid_code' end);
    end if;
    update public.kowo_nda_requests set verified_at=n,otp_hash=null where id=r.id returning * into r;
  end if;
  if p_action='sign' and r.signed_at is null then
    if r.verified_at is null then return jsonb_build_object('error','not_verified'); end if;
    if p->>'version' <> split_part(r.agreement_path,'/',3) then return jsonb_build_object('error','version_mismatch'); end if;
    update public.kowo_nda_requests set signed_at=n, review_hash=p->>'review_hash' where id=r.id returning * into r;
    msg := p->'message';
    insert into public.kowo_nda_outbox(request_id,kind,recipient,subject,body) values(r.id,'signature','contact@getkowo.com',msg->>'subject',msg->>'body');
  end if;
  if p_action='agreement' and r.verified_at is null then return jsonb_build_object('error','not_verified'); end if;
  if p_action='document' and (r.decision is distinct from 'approved' or r.access_expires<=n) then return jsonb_build_object('error','access_denied'); end if;
  if p_action='copy' and (r.signed_at is null or (r.signed_at < n-interval '30 days' and coalesce(r.access_expires,n)<=n)) then return jsonb_build_object('error','access_denied'); end if;
  return to_jsonb(r) - array['session_hash','grant_hash','review_hash','otp_hash'];
end;
$$;
revoke all on function public.kowo_nda_transition(text,jsonb) from public,anon,authenticated;
grant execute on function public.kowo_nda_transition(text,jsonb) to service_role;

insert into storage.buckets(id,name,public,file_size_limit) values ('kowo-nda-private','kowo-nda-private',false,20971520);
-- Restrictive policies also protect this bucket against broad existing permissive policies.
create policy kowo_nda_private_select on storage.objects as restrictive for select to anon,authenticated using (bucket_id <> 'kowo-nda-private');
create policy kowo_nda_private_insert on storage.objects as restrictive for insert to anon,authenticated with check (bucket_id <> 'kowo-nda-private');
create policy kowo_nda_private_update on storage.objects as restrictive for update to anon,authenticated using (bucket_id <> 'kowo-nda-private') with check (bucket_id <> 'kowo-nda-private');
create policy kowo_nda_private_delete on storage.objects as restrictive for delete to anon,authenticated using (bucket_id <> 'kowo-nda-private');

commit;
