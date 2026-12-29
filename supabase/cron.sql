-- Enable pg_cron and pg_net and use Vault for the endpoint and the job secret.
-- This job only invokes the function when work or expiration maintenance is due.
select cron.schedule('kowo-nda-mail', '*/2 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='kowo_nda_endpoint'),
    headers := jsonb_build_object('Content-Type','application/json','x-kowo-job-secret',(select decrypted_secret from vault.decrypted_secrets where name='kowo_nda_job_secret')),
    body := '{"action":"drain"}'::jsonb,
    timeout_milliseconds := 90000
  )
  where exists (select 1 from public.kowo_nda_outbox where (state='pending' and next_at<=now()) or (state='sending' and updated_at<now()-interval '3 minutes'))
    or exists (select 1 from public.kowo_nda_requests where signed_at is null and created_at<now()-interval '1 day')
    or exists (select 1 from public.kowo_nda_outbox o join public.kowo_nda_requests q on q.id=o.request_id where o.kind='otp' and o.state in ('pending','review') and o.body is not null and q.otp_expires<=now());
$$);
