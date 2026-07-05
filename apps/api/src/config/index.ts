import { createClient, SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const projectEnvPath = path.resolve(configDir, '../../../.env');

if (fs.existsSync(projectEnvPath)) {
  dotenv.config({ path: projectEnvPath });
}

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function hasValidSupabaseCredentials(): boolean {
  return Boolean(
    supabaseUrl &&
    supabaseServiceKey &&
    !supabaseUrl.includes('your-project') &&
    !supabaseServiceKey.includes('your-')
  );
}

export function isSupabaseConfigured(): boolean {
  // Use local in-memory mode unless the project explicitly opts into Supabase.
  // This avoids broken 500s when stray system env vars exist but no .env is set up.
  if (process.env.USE_LOCAL_MODE === 'true') return false;
  if (process.env.USE_SUPABASE === 'true') return hasValidSupabaseCredentials();
  if (!fs.existsSync(projectEnvPath)) return false;
  return hasValidSupabaseCredentials();
}

let supabase: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabase) {
    supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });
  }
  return supabase;
}

export const STORAGE_BUCKET = process.env.STORAGE_BUCKET || 'media';
export const PUBLIC_URL = process.env.VITE_PUBLIC_URL || 'http://localhost:5173';
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'abdelghany@admin.com';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'shutterstudio';
export const USE_MEMORY_STORE = !isSupabaseConfigured();

if (USE_MEMORY_STORE) {
  console.log('📦 Running in local mode (in-memory store). Configure Supabase in .env for production.');
}
