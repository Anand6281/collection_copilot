#!/usr/bin/env bash
# Runs the RLS tests against the local Supabase database (`npx supabase start`), or DATABASE_URL.
set -euo pipefail
psql "${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}" -q -o /dev/null -f supabase/tests/rls.sql
