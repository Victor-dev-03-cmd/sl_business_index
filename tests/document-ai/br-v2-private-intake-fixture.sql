-- Disposable PostgreSQL fixture only. Not a production auth or storage implementation.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email_confirmed_at timestamptz);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('fixture.uid',true),'')::uuid$$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
CREATE TABLE public.categories(name text PRIMARY KEY);
INSERT INTO public.categories VALUES('Professional services');
INSERT INTO auth.users VALUES('00000000-0000-4000-8000-000000000001',now()),('00000000-0000-4000-8000-000000000002',now()),('00000000-0000-4000-8000-000000000003',NULL);
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text NOT NULL,public boolean NOT NULL,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(bucket_id text NOT NULL REFERENCES storage.buckets(id),name text NOT NULL,metadata jsonb NOT NULL,PRIMARY KEY(bucket_id,name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO authenticated,anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon;
-- Deliberately broad existing policies: new restrictive policies must contain the new bucket.
CREATE POLICY fixture_broad ON storage.objects FOR ALL TO authenticated,anon USING(true) WITH CHECK(true);

CREATE TABLE public.profiles(id uuid PRIMARY KEY REFERENCES auth.users(id),role text NOT NULL);
INSERT INTO auth.users VALUES('00000000-0000-4000-8000-000000000004',now());
INSERT INTO public.profiles VALUES('00000000-0000-4000-8000-000000000001','vendor'),('00000000-0000-4000-8000-000000000002','vendor'),('00000000-0000-4000-8000-000000000004','admin');
