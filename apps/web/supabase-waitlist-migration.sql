-- Run this in the Supabase SQL Editor:
-- https://supabase.com/dashboard/project/rlvypiebdocvcqitdcmf/sql

-- Create the waitlist table
CREATE TABLE IF NOT EXISTS waitlist (
  id serial PRIMARY KEY,
  email text UNIQUE NOT NULL,
  trade text DEFAULT '',
  ip text,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;

-- Allow anonymous users to insert (waitlist signups from the website)
CREATE POLICY "Allow anonymous insert" ON waitlist
  FOR INSERT TO anon
  WITH CHECK (true);

-- Allow anonymous users to select (for duplicate checking and count)
CREATE POLICY "Allow anonymous select" ON waitlist
  FOR SELECT TO anon
  USING (true);
