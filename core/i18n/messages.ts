import booth from "./messages/booth.json";
import gallery from "./messages/gallery.json";
import lobby from "./messages/lobby.json";
import room from "./messages/room.json";
import shell from "./messages/shell.json";
import studio from "./messages/studio.json";

/** One file per screen or capability, so people editing different modules do not collide. */
export const messages = { booth, gallery, lobby, room, shell, studio };
