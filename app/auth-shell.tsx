"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { AuthUser } from "@/core/contracts";
import { AppShell, type AppShellUser, useToast } from "@/core/ui";
import { getBrowserAuthPort } from "./auth-port";

function toAppShellUser(user: AuthUser | null): AppShellUser | null {
  if (!user) {
    return null;
  }
  const displayName = user.email?.split("@")[0]?.trim();
  return {
    name: displayName && displayName.length > 0 ? displayName : "Thành viên",
    email: user.email,
  };
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = React.useState<AppShellUser | null>(null);

  React.useEffect(() => {
    const authPort = getBrowserAuthPort();
    if (!authPort) {
      return;
    }

    let active = true;
    void authPort
      .currentUser()
      .then((current) => {
        if (active) {
          setUser(toAppShellUser(current));
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      });

    const unsubscribe = authPort.onChange((nextUser) => {
      if (active) {
        setUser(toAppShellUser(nextUser));
      }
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
        title: "Đã đăng xuất",
        description: "Phiên đăng nhập của bạn đã kết thúc.",
      });
      router.push("/login");
      router.refresh();
    } catch {
      toast({
        title: "Không thể đăng xuất",
        description: "Vui lòng thử lại sau ít phút.",
        variant: "destructive",
      });
    }
  }, [router, toast]);

  return (
    <AppShell user={user} onSignOut={handleSignOut}>
      {children}
    </AppShell>
  );
}
