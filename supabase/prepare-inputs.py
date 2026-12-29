"""Organise the five approved documents in an external private staging directory."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('agreement_fr', type=Path)
parser.add_argument('agreement_en', type=Path)
parser.add_argument('compliance', type=Path)
parser.add_argument('payment', type=Path)
parser.add_argument('partnership', type=Path)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
output = args.output.resolve()
if output.is_relative_to(root):
    parser.error('Choisir un dossier de sortie hors du dépôt.')
manifest = {'agreements': {}, 'resources': {}}
inputs = [('agreements','fr',args.agreement_fr,'.pdf'),('agreements','en',args.agreement_en,'.pdf'),('resources','compliance-pack',args.compliance,'.pdf'),('resources','payment-infrastructure',args.payment,'.pptx'),('resources','partnership-brief',args.partnership,'.pptx')]
for kind,name,path,suffix in inputs:
    if path.suffix.lower()!=suffix or not path.is_file() or not 1<=path.stat().st_size<=20*1024*1024:
        parser.error(f'Fichier invalide ou trop volumineux : {path}')
    data=path.read_bytes()
    if not data.startswith(b'%PDF-' if suffix=='.pdf' else b'PK\x03\x04'):
        parser.error(f'Format invalide : {path}')
    digest=hashlib.sha256(data).hexdigest()
    manifest[kind][name]=digest
    target=output/kind/name/digest
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_bytes(data)
print(json.dumps(manifest,separators=(',',':')))
