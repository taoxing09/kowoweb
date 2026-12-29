"""Send one real, explicitly initiated test to the fixed KOWO contact address."""
import json
import os
import re
import urllib.request

endpoint = os.environ['KOWO_NDA_ENDPOINT']
if not re.fullmatch(r'https://[a-z0-9-]+\.supabase\.co/functions/v1/kowo-nda', endpoint):
    raise SystemExit('URL Supabase non valide.')
req = urllib.request.Request(endpoint, data=b'{"action":"mail_test"}', headers={
    'Content-Type': 'application/json', 'x-kowo-job-secret': os.environ['KOWO_NDA_JOB_SECRET']}, method='POST')
with urllib.request.urlopen(req, timeout=60) as response:
    assert json.load(response)['accepted'] is True
print('Message accepté par SMTP. Vérifier sa réception dans contact@getkowo.com.')
