import { linkRequestRoute } from "../link-request";

/** A link to choose a new password. A deactivated account gets none. */
export const POST = linkRequestRoute("RESET_PASSWORD", { isActive: true });
