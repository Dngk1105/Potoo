"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
} from "@/core/ui";
import { roomClient, type RoomPreview, type RoomResult } from "../data/room-client";
import { useDevicePreview } from "../state/use-device-preview";
import { DevicePreview } from "./device-preview";

const POLL_MS = 3000;

/** Why someone cannot even try, or null. */
function refusal(room: RoomPreview): string | null {
  if (room.status === "ended") return "Room này đã kết thúc.";
  if (room.membership === "blocked") return "Host đã chặn bạn khỏi room này.";
  if (room.isFull) return "Room đã đủ 4 người.";
  if (room.status !== "open") return "Host đang khoá room.";
  return null;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-8">
      {children}
    </main>
  );
}

function Refused({ reason, onRetry }: { reason: string; onRetry: () => void }) {
  return (
    <Centered>
      <EmptyState
        headingAs="h1"
        tone="destructive"
        icon={<ShieldAlert className="size-6" aria-hidden="true" />}
        title="Chưa vào được room"
        description={reason}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" variant="outline" onClick={onRetry}>
              Thử lại
            </Button>
            <Button asChild>
              <Link href="/room">Vào room khác</Link>
            </Button>
          </div>
        }
      />
    </Centered>
  );
}

/** Asks again and again until the host answers. Asking also keeps the request in the host's list. */
function WaitingForHost({
  room,
  preview,
  onAdmitted,
  onRefused,
  onGiveUp,
}: {
  room: RoomPreview;
  /** Still on, so that the person sees themselves while they wait. */
  preview: ReturnType<typeof useDevicePreview>;
  onAdmitted: () => void;
  onRefused: (reason: string) => void;
  onGiveUp: () => void;
}) {
  const [offline, setOffline] = React.useState(false);
  const answer = React.useEffectEvent((result: RoomResult<RoomPreview>) => {
    setOffline(!result.ok);
    if (!result.ok) return;
    const { membership } = result.data;
    if (membership === "member") return onAdmitted();
    const reason = refusal(result.data);
    if (reason) onRefused(reason);
    else if (membership !== "pending") onRefused("Host chưa cho bạn vào. Bạn có thể xin lại.");
  });
  React.useEffect(() => {
    let left = false;
    const timer = setInterval(() => {
      void roomClient.peek({ roomId: room.roomId }).then((result) => {
        if (!left) answer(result);
      });
    }, POLL_MS);
    return () => {
      left = true;
      clearInterval(timer);
    };
  }, [room.roomId]);

  return (
    <Centered>
      <section data-slot="waiting-for-host" className="flex w-full flex-col gap-4">
        <div role="status">
          <h1 className="font-display text-2xl">Đang chờ host cho vào</h1>
          <p className="mt-1 text-muted-foreground">
            {offline
              ? "Mất kết nối. Đang thử lại…"
              : `Đã báo cho ${room.hostName ?? "host"}. Giữ trang này mở, được duyệt là vào thẳng lobby.`}
          </p>
        </div>
        <DevicePreview preview={preview} />
        <Button type="button" variant="outline" onClick={onGiveUp}>
          Thôi chờ
        </Button>
      </section>
    </Centered>
  );
}

function PrejoinForm({ room, media }: { room: RoomPreview; media: "real" | "mock" }) {
  const router = useRouter();
  const preview = useDevicePreview(media);
  const [name, setName] = React.useState(room.displayName);
  const [step, setStep] = React.useState<"form" | "joining" | "waiting">("form");
  const [error, setError] = React.useState<string | null>(null);

  const enter = () => {
    preview.handOver();
    router.push(`/room/${room.roomId}/lobby`);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setStep("joining");
    setError(null);
    const result = await roomClient.join(room.roomId, name.trim());
    if (!result.ok) {
      setStep("form");
      setError(result.message);
      return;
    }
    if (result.data.pending) setStep("waiting");
    else enter();
  }

  if (step === "waiting")
    return (
      <WaitingForHost
        room={room}
        preview={preview}
        onAdmitted={enter}
        onRefused={(reason) => {
          setStep("form");
          setError(reason);
        }}
        onGiveUp={() => setStep("form")}
      />
    );

  return (
    <Centered>
      <Card className="w-full" data-slot="prejoin">
        <CardHeader>
          <CardTitle className="text-2xl">{room.name || "Vào room"}</CardTitle>
          <CardDescription>
            {room.hostName ? `Host: ${room.hostName}. ` : ""}Kiểm tra cam, mic và tên trước khi vào.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
            <DevicePreview preview={preview} />
            <div className="space-y-1.5">
              <label htmlFor="prejoin-name" className="block text-sm font-medium text-foreground">
                Tên hiển thị
              </label>
              <Input
                id="prejoin-name"
                required
                maxLength={40}
                autoComplete="nickname"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <Button
              type="submit"
              size="lg"
              disabled={step === "joining" || !name.trim()}
              data-slot="prejoin-enter"
            >
              {step === "joining" ? "Đang vào…" : "Vào lobby"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Centered>
  );
}

/** The door of a room, and what an invite link opens: name, camera and mic, then in. */
export function PrejoinScreen({ roomId, media }: { roomId: string; media: "real" | "mock" }) {
  const [room, setRoom] = React.useState<RoomPreview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  // Coming back to this page shows the form afresh, with the room as it is by then.
  const [visit, setVisit] = React.useState(0);

  const load = React.useCallback(async () => {
    const result = await roomClient.peek({ roomId });
    setRoom(result.ok ? result.data : null);
    setError(result.ok ? refusal(result.data) : result.message);
    setVisit((count) => count + 1);
  }, [roomId]);
  React.useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  if (error) return <Refused reason={error} onRetry={() => void load()} />;
  if (!room)
    return (
      <Centered>
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Đang mở room" />
      </Centered>
    );
  return <PrejoinForm key={visit} room={room} media={media} />;
}
