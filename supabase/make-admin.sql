-- מריצים אחרי שיצרתם למיטל משתמש ב-Authentication, Users.
-- מחליפים את הכתובת באימייל שלה. אם התוצאה ריקה, האימייל לא תואם למשתמש שנוצר.
insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('MEITAL@EXAMPLE.COM')
on conflict do nothing
returning user_id;
