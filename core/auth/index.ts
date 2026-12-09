// UI hints only; Route Handlers and RLS must enforce permissions independently.
export type Permission =
  | { action: "create-room" | "upload-asset" | "send-friend-request"; userId: string | null }
  | {
      action: "join-room";
      userId: string | null;
      hasInvite: boolean;
      isLocked: boolean;
      /** Blocked (room_members.kicked_at). A plain kick removes the membership and may rejoin. */
      isKicked: boolean;
      /** Four active members already, and the user is not one of them. */
      isFull?: boolean;
    }
  | { action: "remove-friend"; userId: string | null; memberIds: readonly string[] }
  | {
      action: "edit-shared-strip";
      userId: string | null;
      isStripOwner: boolean;
      objectLockedByAnother: boolean;
    }
  | {
      /** Owners of a strip are the people in it. Same rule as SQL can_view_strip and k406_save_strip. */
      action:
        | "view-strip"
        | "download-strip"
        | "react-to-strip"
        | "comment-on-strip"
        | "save-personal-strip";
      userId: string | null;
      isStripOwner: boolean;
    }
  | {
      action: "manage-room";
      userId: string | null;
      hostId: string | null;
    }
  | { action: "manage-own-strip"; userId: string | null; isStripOwner: boolean }
  | {
      action: "delete-comment";
      userId: string | null;
      authorId: string | null;
      isStripOwner: boolean;
    }
  | {
      action: "manage-asset";
      userId: string | null;
      ownerId: string | null;
    }
  | {
      action: "use-asset";
      userId: string | null;
      asset: {
        visibility: "public" | "private";
        ownerId: string | null;
        isActiveRoomOrSessionFrame: boolean;
      } | null;
    };

export function can(permission: Permission): boolean {
  const { userId } = permission;
  if (!userId) return false;

  switch (permission.action) {
    case "create-room":
    case "upload-asset":
    case "send-friend-request":
      return true;
    case "join-room":
      return (
        permission.hasInvite && !permission.isLocked && !permission.isKicked && !permission.isFull
      );
    case "remove-friend":
      return permission.memberIds.includes(userId);
    case "edit-shared-strip":
      return permission.isStripOwner && !permission.objectLockedByAnother;
    case "manage-room":
      return permission.hostId === userId;
    case "view-strip":
    case "download-strip":
    case "react-to-strip":
    case "comment-on-strip":
    case "save-personal-strip":
    case "manage-own-strip":
      return permission.isStripOwner;
    case "delete-comment":
      return permission.authorId === userId || permission.isStripOwner;
    case "manage-asset":
      return permission.ownerId === userId;
    case "use-asset":
      return (
        permission.asset !== null &&
        (permission.asset.visibility === "public" ||
          permission.asset.ownerId === userId ||
          permission.asset.isActiveRoomOrSessionFrame)
      );
    default:
      return false;
  }
}
