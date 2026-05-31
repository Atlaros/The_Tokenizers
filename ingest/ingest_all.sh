#!/usr/bin/env bash
# Ingesta del corpus inicial de AuditorIA (MVP).
# Uso:  cd ingest && bash ingest_all.sh
# Requiere: pip install -r requirements.txt  y  .env configurado en la raíz.
set -euo pipefail
cd "$(dirname "$0")"

echo "→ Ingestando corpus tributario y de auditoría (Bolivia)..."

python ingest.py --tipo ley --titulo "IVA - Ley 843"            --fuente "impuestos.gob.bo" data/raw/iva.txt
python ingest.py --tipo ley --titulo "IT - Ley 843"             --fuente "impuestos.gob.bo" data/raw/it.txt
python ingest.py --tipo ley --titulo "IUE - Ley 843"            --fuente "impuestos.gob.bo" data/raw/iue.txt
python ingest.py --tipo ley --titulo "RC-IVA - Ley 843"         --fuente "impuestos.gob.bo" data/raw/rc_iva.txt
python ingest.py --tipo rnd --titulo "RAU"                       --fuente "impuestos.gob.bo" data/raw/ejemplo_rau.txt
python ingest.py --tipo rnd --titulo "Regímenes especiales (RTS/STI)" --fuente "impuestos.gob.bo" data/raw/regimenes_especiales.txt
python ingest.py --tipo rnd --titulo "Facturación electrónica"  --fuente "impuestos.gob.bo" data/raw/facturacion.txt
python ingest.py --tipo norma_auditoria --titulo "Normas de auditoría (NIA) en Bolivia" --fuente "caub.org.bo" data/raw/auditoria_normas.txt

echo "✓ Corpus inicial ingestado."
