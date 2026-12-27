-- 29: chống spam cho hàm nhận hồ sơ từ Google Form. Cách xử lý hồ sơ giữ nguyên như bản đang chạy.
-- Thêm: giới hạn độ dài; mỗi email tối đa 5 lần/24 giờ; toàn bộ form tối đa 60 lần/giờ.
begin;
create schema if not exists private;
create table if not exists private.form_submissions(email text not null, at timestamptz not null default now());
create index if not exists form_submissions_at on private.form_submissions(at);
alter table private.form_submissions enable row level security;
revoke all on private.form_submissions from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_application(p_key text, p_name text, p_email text, p_phone text, p_position text, p_note text, p_extra jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; cid bigint; cur_stage text; ex jsonb; mail text;
begin
  select value into k from public.app_settings where key = 'form_key';
  if k is null or p_key is distinct from k then raise exception 'invalid key'; end if;
  if coalesce(trim(p_name),'') = '' or coalesce(trim(p_email),'') = '' then
    raise exception 'name and email required';
  end if;

  mail := lower(trim(p_email));
  if length(p_name) > 150 or length(mail) > 200 or length(coalesce(p_phone,'')) > 40
     or length(coalesce(p_position,'')) > 200 or length(coalesce(p_note,'')) > 4000
     or length(coalesce(p_extra,'{}'::jsonb)::text) > 20000 then
    raise exception 'input too long';
  end if;
  delete from private.form_submissions where at < now() - interval '2 days';
  if (select count(*) from private.form_submissions where email = mail and at > now() - interval '24 hours') >= 5
     or (select count(*) from private.form_submissions where at > now() - interval '1 hour') >= 60 then
    raise exception 'too many submissions, try again later';
  end if;
  insert into private.form_submissions(email) values (mail);

  ex := coalesce(p_extra,'{}'::jsonb) || jsonb_build_object('form_at', now());

  select id, stage into cid, cur_stage from public.candidates
   where lower(email) = lower(trim(p_email))
     and stage not in ('Nhận việc','Onboarding','Đã nhận')
   order by id desc limit 1;

  if cid is null then
    insert into public.candidates(name, position, phone, email, source, stage, note, extra)
    values (trim(p_name), p_position, p_phone, lower(trim(p_email)), 'Trực tiếp', 'Offer', p_note, ex)
    returning id into cid;
  else
    update public.candidates set
      name     = trim(p_name),
      position = coalesce(nullif(p_position,''), position),
      phone    = coalesce(nullif(p_phone,''), phone),
      note     = coalesce(nullif(p_note,''), note),
      extra    = coalesce(extra,'{}'::jsonb) || ex,
      stage    = case when stage in ('Mới','New','Phỏng vấn','Interview') then 'Offer' else stage end
    where id = cid;
  end if;
  return json_build_object('ok', true, 'id', cid, 'matched', cur_stage is not null);
end $function$;
commit;

select case when pg_get_functiondef('public.submit_application(text,text,text,text,text,text,jsonb)'::regprocedure) like '%form_submissions%'
  then 'đã bật chống spam' else 'CHƯA bật' end as ket_qua;
