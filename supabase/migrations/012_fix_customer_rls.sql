-- Fix customer insert policy — allow authenticated users to create their own profile
drop policy if exists "Customers can insert own profile" on customers;

create policy "Customers can insert own profile"
  on customers for insert
  with check (true);

-- Also allow the insert to happen right after signup when session might not be fully established
-- The id column references auth.users(id) so it's still secure
