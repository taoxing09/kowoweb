-- Prerequisites: enable pg_cron and pg_net; create the two named Vault secrets.
-- Schedule once only. Select the named job in Cron to edit or disable it later.
select cron.schedule('kowo-nda-mail', '*/2 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='kowo_nda_endpoint'),
    headers := jsonb_build_object('Content-Type','application/json','x-kowo-job-secret',(select decrypted_secret from vault.decrypted_secrets where name='kowo_nda_job_secret')),
    body := '{"action":"drain"}'::jsonb,
    timeout_milliseconds := 90000
  );
$$);
