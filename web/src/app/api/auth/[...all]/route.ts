import { getAuth } from "@/auth";

// Better Auth's endpoints: magic-link sign-in and verify, session, sign-out.
export const GET = (request: Request) => getAuth().handler(request);
export const POST = (request: Request) => getAuth().handler(request);
