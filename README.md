# CRS Pool Pulse

An anonymous, self-reported survey for CRS scores from 500 to 600. It displays the exact response count for each score, nested under expandable score bands. Counts cover submissions from the last 30 days.

## Connect Supabase

1. Create a Supabase project and open its SQL Editor.
2. Run [`setup.sql`](setup.sql). It creates the response table, allows anonymous score inserts only, and exposes an aggregate-only results function. Row-level security prevents the public key from reading individual responses.
3. In the project API settings, copy the **Project URL** and the **publishable key** (or legacy `anon` key).
4. In [`survey.js`](survey.js), replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` with those values.
5. To publish independently, create a separate GitHub repository, add these project files, and enable GitHub Pages with the GitHub Actions source. The included workflow deploys the site. If the repository is named `CRS_Pool_Pulse` under `dhanashekar-raja`, the URL will be:

   `https://dhanashekar-raja.github.io/CRS_Pool_Pulse/`

Only the public publishable/anon key belongs in this page. **Never put a Supabase `service_role` or secret key in client-side code.** The table policy and function permissions are designed to limit public access to score submission and aggregate counts.

## Data and limitations

- The only submitted field is the CRS score. Supabase adds a server-generated submission time, and the dashboard counts responses from the previous 30 days.
- The page does not ask for names, emails, profile numbers, or immigration documents. An anonymous submission cannot be individually identified or removed.
- Submissions are voluntary and self-reported. Repeat submissions, automated entries, and inaccurate scores cannot be ruled out; results are directional and are not an IRCC statistic.
- The survey is not affiliated with IRCC.
