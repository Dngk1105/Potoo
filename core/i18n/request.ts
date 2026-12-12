import { getRequestConfig } from "next-intl/server";
import { messages } from "./messages";

// One locale for now. A second language adds a message set and picks it here.
export default getRequestConfig(async () => ({ locale: "vi", messages }));
