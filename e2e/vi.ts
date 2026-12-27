import { createTranslator } from "use-intl/core";
import { messages } from "../core/i18n/messages";

/** The same strings the app renders, so a copy change in core/i18n/messages does not break specs. */
export const t = createTranslator({ locale: "vi", messages });
