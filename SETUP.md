# Meital'is Travel: going live

The site is plain files. No build step, no monthly cost.

## 1. Database (Supabase, about 5 minutes)
1. Sign up at supabase.com with Meital's email (free plan) and create a project. Region: Frankfurt (closest to Israel).
2. **SQL Editor** > paste all of `supabase/setup.sql` > Run. This creates the deals table, the image storage and the first two deals.
3. **Authentication > Users > Add user > Create new user**: Meital's email and a strong password. Tick "Auto Confirm User".
4. **SQL Editor** > paste `supabase/make-admin.sql`, put her email in it > Run. It must return one row.
5. **Authentication > Sign In / Providers**: turn off "Allow new users to sign up".
6. **Authentication > URL Configuration**: Site URL `https://meitalistravel.com`, Redirect URL `https://meitalistravel.com/admin/` (needed for "forgot password").
7. **Project Settings > API Keys**: copy the project URL and the **publishable** key into `js/config.js`. Never put the secret / service_role key in this folder.

## 2. GitHub Pages
1. On Meital's GitHub account create a public repository and push the contents of this folder to `main`.
2. **Settings > Pages**: deploy from branch `main`, folder `/ (root)`. Custom domain: `meitalistravel.com`.

## 3. Domain DNS (where the domain was bought)
| Type | Name | Value |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | `<github-username>.github.io` |

When the DNS check passes, tick **Enforce HTTPS**.

## 4. Smart deal filling and flyer generator
1. Supabase **SQL Editor** > paste all of `supabase/smart-deal.sql` > Run.
2. Supabase **Edge Functions** > Deploy a new function > name it exactly `smart-deal` > paste `supabase/functions/smart-deal/index.ts`. Leave "Verify JWT with legacy secret" on. The function also checks for the admin itself.
3. In the control room > "הגדרות ותקציב": paste one OpenAI API key (platform.openai.com/api-keys, permission "All") and set the monthly budget in dollars. It writes the text (`gpt-6.2-sol`, a few cents) and designs the whole flyer, Hebrew text included (`gpt-image-2.6-sunburst`, an estimated 10 to 15 cents per design or change). A ChatGPT subscription is separate: the API account needs its own credit. OpenAI may ask to verify the organization before it makes images.
4. "הוספת כסף" opens OpenAI's billing page. OpenAI does not let the site read the balance, so type it there after each top-up; the site counts down from it and warns below $2.

The key sits encrypted in Supabase Vault and never returns to the browser. The budget counts this site only, by calendar month in Israel. The last action before the limit can pass it by a few cents. The image AI draws the letters too, so after every design a second call reads the flyer and compares it with the wanted text; Meital should still check price, dates and phone before posting. The style comes from `img/flyer/` (two of her real flyers, a third with the face blurred, and the logo), which the function loads from the live site. When Meital adds her own photo, OpenAI blends her into the flyer; the photo is sent for that request only and the site does not store it.

## Control room
`https://meitalistravel.com/admin/` (also linked at the bottom of the site).

Free Supabase projects pause after about a week with no activity. Every visit to the site counts as activity. If deals ever stop loading, open the Supabase dashboard and press "Restore project".

## Try it on this computer
`npx serve` in this folder, then open the address it prints. Until `js/config.js` is filled in, the control room runs in demo mode on localhost only: any email and password work, and changes stay in that browser.

## 5. Instagram videos ("בואו לטייל איתי")
Run `supabase/reels.sql` once in the SQL Editor. In the control room, the button "סרטונים מאינסטגרם" opens their screen; "+ סרטון מאינסטגרם" takes only the link and a short title. The video is shown through Instagram's own embed player (cover picture with a play button; a tap opens Instagram). The `reels` bucket is only for clips uploaded before 28 December 2026. If Supabase cannot be reached, the site shows the five videos written in `index.html`.
