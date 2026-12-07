# Pasticeri 7ven — website

Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · Supabase

```bash
npm install
npm run dev      # http://localhost:3000   ·   admin: http://localhost:3000/admin
npm run build && npm start
```

## Paneli Admin (Supabase)

Te **`/admin`** mund të ndryshoni pa prekur kodin:

- **Porositë** — porositë e klientëve nga faqja (butonat “Porosit” dhe forma e tortës) shfaqen live;
  telefononi/shkruani klientit në WhatsApp, ndryshoni statusin (E re → Në punë → Gati → Përfunduar),
  shtoni shënime të brendshme. Kërkon skedarin [`supabase/orders.sql`](supabase/orders.sql).
- **Produktet** — shtoni, ndryshoni, fshini, fshehni dhe renditni produktet, me foto
- **Galeria** — ngarkoni fotot e seksionit Instagram (disa njëherësh), renditini, fshini
- **Informacioni** — telefoni, WhatsApp, adresa, linku i Google Maps, orari

Ndryshimet shfaqen në faqe menjëherë pas ruajtjes.

### Lidhja me Supabase (një herë)

1. Krijoni një projekt falas në [supabase.com](https://supabase.com).
2. **SQL Editor → New query** → ngjisni gjithë skedarin [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   Kjo krijon tabelat, rregullat e sigurisë, hapësirën për fotot (`images`) dhe produktet fillestare.
3. **Authentication → Users → Add user**: shkruani email-in dhe fjalëkalimin tuaj, shënoni *Auto Confirm User*.
4. Bëjeni këtë përdorues admin (SQL Editor), me email-in tuaj:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'EMAIL-JUAJ@shembull.com';
   ```
5. **Authentication → Sign In / Providers → Email**: çaktivizoni *Allow new users to sign up*
   (që askush tjetër të mos krijojë llogari).
6. **Project Settings → API**: kopjoni *Project URL* dhe *anon public key* te një skedar `.env.local`
   (shihni `.env.example`):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
7. Rinisni `npm run dev`. Në prodhim (Vercel etj.) vendosni të njëjtat variabla dhe bëni **build përsëri**,
   sepse vlerat `NEXT_PUBLIC_*` futen në kod gjatë build-it.

### Siguria

- Vetëm përdoruesit në tabelën `admins` mund të shkruajnë (Row Level Security në çdo tabelë dhe te fotot).
- Çelësi *anon* është publik nga natyra; **mos** përdorni kurrë çelësin *service_role* në këtë projekt.
- Faqja `/admin` nuk indeksohet nga Google.

### Nëse Supabase nuk është lidhur

Faqja punon gjithsesi me përmbajtjen fillestare nga `src/content/site.ts`
(`defaultSettings`, `defaultProducts`, `defaultGallery`).

## Struktura

| Ku | Çfarë |
|---|---|
| `src/content/site.ts` | Tekstet statike (hero, kategoritë, rreth nesh…) + vlerat fillestare |
| `src/lib/content.ts` | Lexon produktet/galerinë/informacionin nga Supabase (rifreskim çdo 60 s) |
| `src/components/admin/` | Paneli admin |
| `src/app/admin/actions.ts` | Rifreskon faqen publike menjëherë pas ruajtjes (vetëm për admin) |
| `supabase/schema.sql` | Tabelat, rregullat e sigurisë, hapësira e fotove, të dhënat fillestare |

## Fotot

Fotot në `public/images/` janë **foto të përkohshme nga Unsplash** (licencë falas). Zëvendësojini
me fotot reale të 7ven: produktet dhe galerinë nga `/admin`; fotot e hero-s, kategorive dhe
seksionit “Rreth nesh” duke zëvendësuar skedarët me të njëjtin emër.

## Të dhëna të verifikuara

Nga profili publik i Instagramit (@pasticeri_seven): emri, linku i Threads dhe highlights
"Marim Porosi", "Torta", "Ëmbëlsira", "☕🥐". Vendndodhja "Sukth". Asgjë tjetër nuk është shpikur.
