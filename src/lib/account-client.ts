import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
export const accountClient = createAuthClient({ basePath: "/api/public/auth", plugins: [inferAdditionalFields({ user: { accountType: { type: "string" }, dateOfBirth: { type: "string" } } })] });
