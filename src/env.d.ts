interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly SUPABASE_SERVICE_ROLE_KEY?: string;
  readonly RESEND_API_KEY?: string;
  readonly CONTACT_TO_EMAIL?: string;
  readonly CONTACT_FROM_EMAIL?: string;
  readonly ISR_BYPASS_TOKEN?: string;
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
  readonly TURNSTILE_SECRET_KEY?: string;
  readonly CRON_SECRET?: string;
  readonly PAYSTACK_SECRET_KEY?: string;
  readonly PAYSTACK_TEST_SECRET_KEY?: string;
  readonly PAYSTACK_LIVE_SECRET_KEY?: string;
  readonly ADMIN_ORIGINS?: string;
  readonly SITE_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
