// Local-development sample accounts from supabase/seed.sql. The password is the
// public seed value and only works against a local Supabase. Dead-code
// eliminated from production builds, except the local one of `npm run dev:phone`.
export const SAMPLE_LOGIN_ENABLED =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SAMPLE_LOGIN === "1";

export const SAMPLE_ACCOUNTS = [
  { label: "An (host)", email: "an@potoo.test", password: "Password123!" },
  { label: "Binh", email: "binh@potoo.test", password: "Password123!" },
  { label: "Chi", email: "chi@potoo.test", password: "Password123!" },
  { label: "Duy", email: "duy@potoo.test", password: "Password123!" },
] as const;

export type SampleAccount = { label: string; email: string; password: string };

/**
 * The hidden copy `/login?sample=<email>` asks for, if there is one: e2e workers each sign in
 * as their own `w<n>-<name>@potoo.test` so that tests run side by side.
 */
export function hiddenSampleAccount(email: string | null): SampleAccount | null {
  if (!email || !/^w[1-7]-(?:an|binh|chi|duy)@potoo\.test$/.test(email)) return null;
  return { label: email, email, password: SAMPLE_ACCOUNTS[0].password };
}
