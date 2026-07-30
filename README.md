# Crafted Future

Static multi-page website for a premium web design business.

## Pages

- `index.html`
- `services.html`
- `portfolio.html`
- `about.html`
- `pricing.html`
- `contact.html`
- `privacy.html`
- `terms.html`

## Notes

- Shared styles live in `assets/styles.css`
- Shared behavior lives in `assets/app.js`

## Contact form emails (Resend + Vercel)

The contact forms (`index.html` and `contact.html`) POST to a serverless function at
`/api/contact` (`api/contact.js`). On each submission it sends **two** emails via
[Resend](https://resend.com):

1. A notification to the studio inbox (`TO_EMAIL`), with `reply-to` set to the sender.
2. An auto-reply confirmation to the person who submitted the form, telling them we
   received their message and will respond within 24 hours.

### One-time setup

1. Create a free account at [resend.com](https://resend.com).
2. Create an API key at **resend.com/api-keys** (it starts with `re_`).
3. (Optional but recommended) Verify your own domain under **Domains** so emails send
   from e.g. `hello@yourdomain.com` and stay out of spam. To test right away you can
   skip this and use the built-in `onboarding@resend.dev` sender — but note the test
   sender can only deliver to your own Resend account email.
4. Deploy the project to Vercel (import the repo, framework preset: **Other**).
5. In **Vercel → Project → Settings → Environment Variables**, add:

   | Name              | Value                                   | Required |
   |-------------------|-----------------------------------------|----------|
   | `RESEND_API_KEY`  | your `re_...` key                       | yes      |
   | `TO_EMAIL`        | `craftedfuturestudio@gmail.com`         | optional |
   | `FROM_EMAIL`      | `onboarding@resend.dev` or your domain  | optional |
   | `BRAND_NAME`      | `Crafted Future`                        | optional |

6. Redeploy. Submit a test message — you should get the enquiry, and the sender gets
   the confirmation.

### Local development

Run with the Vercel CLI so the `/api` function works locally:

```
npm i -g vercel
vercel dev
```

Copy `.env.example` to `.env` and fill in `RESEND_API_KEY` first.

> Note: opening the HTML files directly (or via XAMPP) will **not** run the `/api`
> function — serverless functions only run under `vercel dev` or on Vercel. If no
> endpoint responds, the form gracefully falls back to opening the visitor's email app.
