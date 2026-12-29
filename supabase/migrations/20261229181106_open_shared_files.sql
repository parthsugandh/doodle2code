-- The server first asks for a file's info, as an operation of its own, before it sends the file. Both are
-- about one file by its full name. Asking for a list still gives nothing.
alter policy "Open files of a shared website" on storage.objects
using (
  bucket_id = 'files'
  and storage.allow_any_operation(array['object.get_authenticated', 'object.get_authenticated_info'])
  and private.is_shared(name)
);
