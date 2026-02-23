-- Allow electricians to delete their own jobs
create policy "Users can delete own jobs"
  on jobs for delete
  using (electrician_id = auth.uid());
