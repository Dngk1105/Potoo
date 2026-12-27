import { createTranslator } from "use-intl/core";
import { messages } from "./messages";

/**
 * For code that is not a React component: the data layer, server actions, zod schemas.
 * Components use useTranslations instead. A second language changes the locale here.
 */
export const translate = createTranslator({ locale: "vi", messages });
