"""Organise approved PDFs into external private staging; agreements selected per resource."""
import argparse
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
resources = ('compliance-pack', 'payment-infrastructure', 'partnership-brief')
for resource in resources:
    for lang in ('fr', 'en'):
        parser.add_argument(f'--{resource}-nda-{lang}', type=Path, required=True)
    parser.add_argument(f'--{resource}', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
output = args.output.resolve()
if output.is_relative_to(root):
    parser.error('Choisir un dossier de sortie hors du dépôt.')

def stage(kind, name, path):
    if path.suffix.lower() != '.pdf' or not path.is_file() or not 1 <= path.stat().st_size <= 20*1024*1024:
        parser.error(f'PDF invalide ou trop volumineux : {path}')
    data = path.read_bytes()
    if not data.startswith(b'%PDF-'):
        parser.error(f'Format invalide : {path}')
    digest = hashlib.sha256(data).hexdigest()
    target = output / kind / name / digest
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return digest

manifest = {'agreements': {}, 'resources': {}}
for resource in resources:
    key = resource.replace('-', '_')
    manifest['agreements'][resource] = {
        lang: stage('agreements', lang, getattr(args, f'{key}_nda_{lang}'))
        for lang in ('fr','en')
    }
    manifest['resources'][resource] = stage('resources', resource, getattr(args, key))
print(json.dumps(manifest, separators=(',', ':')))
