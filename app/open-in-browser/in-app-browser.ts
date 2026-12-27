/** Apps that open links in their own web view, where Google sign-in and the camera often fail. */
const IN_APP_MARKERS = [
  /Zalo/i,
  /FBAN|FBAV|FB_IAB|FBIOS/,
  /Messenger/i,
  /Instagram/i,
  /Line\//,
  /MicroMessenger/i,
  /TikTok|musical_ly|BytedanceWebview/i,
  /Snapchat/i,
  /Twitter|TwitterAndroid/,
];

export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return IN_APP_MARKERS.some((marker) => marker.test(userAgent));
}

export type MobileOs = "android" | "ios" | "other";

export function mobileOs(userAgent: string): MobileOs {
  if (/Android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  return "other";
}

/** Only paths on this site; anything else becomes the home page. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\"))
    return "/";
  return value;
}

/** Link that asks Chrome to open the page: an Android intent, or Chrome's scheme on iPhone. */
export function chromeLink(os: MobileOs, url: URL): string | null {
  const rest = `${url.host}${url.pathname}${url.search}`;
  if (os === "android") {
    return `intent://${rest}#Intent;scheme=${url.protocol.replace(":", "")};package=com.android.chrome;end`;
  }
  if (os === "ios")
    return `${url.protocol === "https:" ? "googlechromes" : "googlechrome"}://${rest}`;
  return null;
}
