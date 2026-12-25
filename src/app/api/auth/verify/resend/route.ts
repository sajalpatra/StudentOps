import { linkRequestRoute } from "../../link-request";

/** A new link for someone who has not confirmed their email yet. */
export const POST = linkRequestRoute("VERIFY_EMAIL", { emailVerifiedAt: null });
