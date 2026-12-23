-- Supabase refuses an update without a where clause in requests from the app, even inside a trigger.
create or replace function private.bump_revision() returns trigger
language plpgsql security definer set search_path = '' as
$$ begin update private.revision set n = n + 1 where only_row; return null; end $$;
