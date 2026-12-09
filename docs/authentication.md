# Authentication configuration

The browser uses Supabase Auth's official JavaScript client with PKCE and persistent SDK-managed sessions. Registration and password recovery request an email link. Open the link in the same browser and at the same application origin that initiated it so the stored PKCE verifier is available. Signing in grants access to account routes. A settings password change sends the current password to Auth over HTTPS. Recovery requires a Supabase recovery session.

## Supabase project settings

1. Open **Authentication → Sign In / Providers → Email**. Enable email sign-in and keep **Confirm email** enabled. Allow new user signups when ready for registration. Set the minimum password length to at least eight and enable **Require current password** if available. For settings-based changes, use the current-password option with this app or sign in again if your project requires a recent session.
2. Open **Authentication → URL Configuration**. During development use `http://localhost:5173` as the **Site URL** if the project has no deployed frontend. Add the exact redirect URLs `http://localhost:5173/auth/confirm` and `http://localhost:5173/reset-password`. Add matching URLs for `http://127.0.0.1:5173` only if testing on that origin.
3. After release, set **Site URL** to your exact Render HTTPS origin. Keep localhost entries as needed and add `https://YOUR-SITE.onrender.com/auth/confirm` and `https://YOUR-SITE.onrender.com/reset-password` with the final hostname substituted.
4. Keep the default confirmation and recovery URL links in the Supabase email templates. If using custom templates, ensure the confirmation links preserve the configured redirect.
5. Check that the Data API is enabled and exposes the `public` schema. Table privileges remain governed by migrations.

[Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow) · [Password security](https://supabase.com/docs/guides/auth/password-security)

## Email delivery and public registration

Supabase's default sender only delivers to authorized addresses on the project team and is currently limited to two messages per project per hour across the email-sending Auth endpoints. It is suitable for small authorized demonstrations.

Public registration and recovery require a suitable SMTP provider and a verified sender. If the team has a zero-cost provider and sender available, open **Authentication → Emails → SMTP Settings**. Enable custom SMTP and enter the provider's host, port, username, password, and verified sender address. Configure the project's email rate in **Authentication → Rate Limits** within provider limits. With SMTP enabled, use a designated test mailbox to verify one registration, one confirmation, and one recovery end to end. Keep Auth confirmation enabled throughout.

No SMTP provider or sender credentials were supplied. The repository includes no SMTP service or credentials. Email delivery and the project's URL allowlist must be confirmed in the dashboard before public registration. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
