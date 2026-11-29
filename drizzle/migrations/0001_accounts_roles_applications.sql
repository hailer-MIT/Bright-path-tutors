CREATE TYPE public.app_role AS ENUM ('admin','teacher','parent','student');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en','am')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "Own or admin read profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE POLICY "Own or admin read roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
  -- Bootstrap: first account ever becomes admin; everyone else starts as parent.
  PERFORM pg_advisory_xact_lock(hashtext('bpt_first_admin'));
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'parent');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.tutor_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  telegram_username text,
  subjects text[] NOT NULL DEFAULT '{}',
  years_experience int NOT NULL DEFAULT 0 CHECK (years_experience >= 0),
  bio text,
  references_text text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tutor_applications_user_idx ON public.tutor_applications (user_id, created_at DESC);
CREATE INDEX tutor_applications_status_idx ON public.tutor_applications (status, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.tutor_applications TO authenticated;
GRANT ALL ON public.tutor_applications TO service_role;
ALTER TABLE public.tutor_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read applications" ON public.tutor_applications FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Submit own pending application" ON public.tutor_applications FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND status = 'pending' AND reviewed_by IS NULL);
CREATE POLICY "Admins review applications" ON public.tutor_applications FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.family_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id uuid NOT NULL,
  invitee_email text NOT NULL,
  relation text NOT NULL DEFAULT 'student' CHECK (relation IN ('student','parent')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  responded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);
CREATE INDEX family_invitations_inviter_idx ON public.family_invitations (inviter_id, created_at DESC);
CREATE INDEX family_invitations_email_idx ON public.family_invitations (lower(invitee_email));
GRANT SELECT, INSERT ON public.family_invitations TO authenticated;
GRANT ALL ON public.family_invitations TO service_role;
ALTER TABLE public.family_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Inviter or invitee read" ON public.family_invitations FOR SELECT TO authenticated
  USING (inviter_id = (select auth.uid()) OR lower(invitee_email) = lower((select auth.jwt()->>'email')));
CREATE POLICY "Parents invite" ON public.family_invitations FOR INSERT TO authenticated
  WITH CHECK (inviter_id = (select auth.uid()) AND status = 'pending'
    AND lower(invitee_email) <> lower((select auth.jwt()->>'email')));

-- Invitee responds; only status/responder change, only while pending.
CREATE OR REPLACE FUNCTION public.respond_family_invitation(_id uuid, _accept boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.family_invitations;
BEGIN
  SELECT * INTO r FROM public.family_invitations WHERE id = _id FOR UPDATE;
  IF r.id IS NULL OR lower(r.invitee_email) <> lower(auth.jwt()->>'email') THEN RAISE EXCEPTION 'Invitation not found'; END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'Invitation already answered'; END IF;
  UPDATE public.family_invitations
    SET status = CASE WHEN _accept THEN 'accepted' ELSE 'declined' END,
        responded_by = auth.uid(), responded_at = now()
    WHERE id = _id;
  IF _accept THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), r.relation::public.app_role) ON CONFLICT DO NOTHING;
  END IF;
  RETURN CASE WHEN _accept THEN 'accepted' ELSE 'declined' END;
END $$;
REVOKE EXECUTE ON FUNCTION public.respond_family_invitation(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_family_invitation(uuid, boolean) TO authenticated;

CREATE TABLE public.testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL,
  author_name text NOT NULL,
  body_en text,
  body_am text,
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (body_en IS NOT NULL OR body_am IS NOT NULL)
);
CREATE INDEX testimonials_approved_idx ON public.testimonials (approved, created_at DESC);
CREATE INDEX testimonials_author_idx ON public.testimonials (author_id);
GRANT SELECT ON public.testimonials TO anon;
GRANT SELECT, INSERT, UPDATE ON public.testimonials TO authenticated;
GRANT ALL ON public.testimonials TO service_role;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads approved" ON public.testimonials FOR SELECT TO anon USING (approved);
CREATE POLICY "Approved, own or admin read" ON public.testimonials FOR SELECT TO authenticated
  USING (approved OR author_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Write own unapproved" ON public.testimonials FOR INSERT TO authenticated
  WITH CHECK (author_id = (select auth.uid()) AND approved = false);
CREATE POLICY "Admins moderate" ON public.testimonials FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

INSERT INTO public.testimonials (author_id, author_name, body_en, body_am, approved) VALUES
  ('00000000-0000-0000-0000-000000000000', 'Almaz T., parent', 'Ruth''s maths score went from 62 to 81 in one term. I see every session on Telegram.', 'የሩት የሂሳብ ውጤት በአንድ ተርም ከ62 ወደ 81 ከፍ አለ። እያንዳንዱን ክፍለ ጊዜ በቴሌግራም አያለሁ።', true),
  ('00000000-0000-0000-0000-000000000000', 'Yonas K., grade 11', 'Physics finally makes sense. My tutor is patient and always on time.', 'ፊዚክስ በመጨረሻ ገባኝ። አስተማሪዬ ታጋሽ ናቸው፣ ሁሌም በሰዓቱ ይገኛሉ።', true);