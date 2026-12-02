#!/usr/bin/env bash
# Fails if a service-role key or live secret pattern appears in client code or the build output.
set -euo pipefail

dirs=(src)
if [ -d dist ]; then
  dirs+=(dist)
fi

# service_role, SUPABASE_SERVICE, base64 of "service_role" at 3 alignments, sk_live
patterns='service_role|SUPABASE_SERVICE|c2VydmljZV9yb2xl|NlcnZpY2Vfcm9sZ|zZXJ2aWNlX3JvbG|sk_live'

if matches=$(grep -rEl -- "$patterns" "${dirs[@]}"); then
  echo "Secret pattern found in:" >&2
  echo "$matches" >&2
  exit 1
fi

echo "No secrets found"
