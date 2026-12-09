// Local-development sample accounts from supabase/seed.sql. The password is the
// public seed value and only works against a local Supabase. Dead-code
// eliminated from production builds because of the NODE_ENV check.
export const SAMPLE_LOGIN_ENABLED = process.env.NODE_ENV !== "production";

export const SAMPLE_ACCOUNTS = [
  { label: "An (host)", email: "an@potoo.test", password: "Password123!" },
  { label: "Binh", email: "binh@potoo.test", password: "Password123!" },
  { label: "Chi", email: "chi@potoo.test", password: "Password123!" },
  { label: "Duy", email: "duy@potoo.test", password: "Password123!" },
] as const;
