import "server-only";
import { fallback, http } from "viem";
import { IS_LOCAL, RPC_URLS } from "./chain";

/**
 * Chain addresses for the server's own requests. SERVER_RPC is a private
 * address (a paid RPC with its key in the URL) for the chain the site runs
 * on. It is read only here, never under a NEXT_PUBLIC_ name, so it never
 * reaches a visitor's browser. The public addresses stand behind it.
 */
const PRIVATE = IS_LOCAL ? undefined : process.env.SERVER_RPC || undefined;

export const SERVER_RPC_URLS: string[] = PRIVATE ? [PRIVATE, ...RPC_URLS] : RPC_URLS;

export const serverTransport = () => fallback(SERVER_RPC_URLS.map((url) => http(url)));
