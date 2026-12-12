"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { AuthUser } from "@/core/contracts";
import { translate } from "@/core/i18n/translate";
import { AppShell, type AppShellUser, useToast } from "@/core/ui";
import { createSupabaseBrowserAuthClient } from "@/core/adapters";
import { getBrowserAuthPort } from "./auth-port";

function toAppShellUser(user: AuthUser | null): AppShellUser | null {
  if (!user) {
    return null;
  }
  const displayName = user.email?.split("@")[0]?.trim();
  return {
    name: displayName && displayName.length > 0 ? displayName : translate("shell.defaults.member"),
    email: user.email,
  };
}

/** The name and picture of the Google account, where there is one. */
async function fetchProfile(): Promise<Partial<AppShellUser>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return {};
  const { data } = await createSupabaseBrowserAuthClient(url, key).auth.getSession();
  const profile: Record<string, unknown> = data.session?.user.user_metadata ?? {};
  const text = (value: unknown) => (typeof value === "string" && value ? value : undefined);
  const name = text(profile.full_name) ?? text(profile.name);
  const avatarUrl = text(profile.avatar_url);
  return { ...(name && { name }), ...(avatarUrl && { avatarUrl }) };
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell.auth");
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = React.useState<AppShellUser | null>(null);

  React.useEffect(() => {
    const authPort = getBrowserAuthPort();
    if (!authPort) {
      return;
    }

    let active = true;
    let shown: string | null = null;
    async function addProfile(id: string) {
      const profile = await fetchProfile();
      if (active && shown === id) setUser((before) => before && { ...before, ...profile });
    }
    function show(current: AuthUser | null) {
      const same = current !== null && current.id === shown;
      shown = current?.id ?? null;
      if (same) return;
      setUser(toAppShellUser(current));
      if (!current) return;
      // Not inside this call: Supabase holds a lock while it tells of a change.
      setTimeout(() => void addProfile(current.id), 0);
    }
    void authPort
      .currentUser()
      .then((current) => {
        if (active) show(current);
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      });

    const unsubscribe = authPort.onChange((nextUser) => {
      if (active) show(nextUser);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleSignOut = React.useCallback(async () => {
    const authPort = getBrowserAuthPort();
    if (!authPort) {
      return;
    }
    try {
      await authPort.signOut();
      setUser(null);
      toast({
        title: t("logoutSuccessTitle"),
        description: t("logoutSuccessDescription"),
      });
      router.push("/login");
      router.refresh();
    } catch {
      toast({
        title: t("logoutFailTitle"),
        description: t("logoutFailDescription"),
        variant: "destructive",
      });
    }
  }, [router, toast, t]);

  return (
    <AppShell user={user} onSignOut={handleSignOut}>
      {children}
    </AppShell>
  );
}
