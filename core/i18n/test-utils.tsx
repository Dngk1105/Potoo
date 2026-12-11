import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { createTranslator } from "use-intl/core";
import { messages } from "./messages";

/** Render a component that calls useTranslations, with the real Vietnamese messages. Returns HTML. */
export function renderWithIntl(ui: ReactElement): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

/** The expected text for an assertion, e.g. tr("shell.notFound.title"). Same strings the app renders. */
export const tr = createTranslator({ locale: "vi", messages });
