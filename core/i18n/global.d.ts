import type { messages } from "./messages";

// Makes t("wrong.key") a type error.
declare module "next-intl" {
  interface AppConfig {
    Locale: "vi";
    Messages: typeof messages;
  }
}
