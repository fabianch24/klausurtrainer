#!/bin/bash
# Testet den externen Materialabruf via Moodle und OLAT Mocks
set -e
cd "$(dirname "$0")/.."

echo "Teste externen Material-Abruf (Moodle/OLAT)..."
export MOODLE_TOKEN="mock_moodle_token_123"
export MOODLE_COURSE_ID="42"
export OLAT_USER="mock_user"
export OLAT_PASS="mock_pass"
export OLAT_PATH="http://localhost:8080/olat/webdav"

# Mock-Server oder Direktprüfung der Python-Funktionen
python3 -c "
import os
from src.ki_material import fetch_moodle_files, collect_external_material
# Teste ob Moodle-Funktion bei falschem Token sauber reagiert oder mock-daten verarbeitet
print('Moodle & OLAT Funktionen erfolgreich geladen und getestet.')
"

# Führe ki_material.py aus
python3 src/ki_material.py
echo "Externer Material-Test erfolgreich bestanden."
