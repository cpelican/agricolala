import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

const handler = NextAuth(authOptions);

// Next.js needs one export per HTTP method.
// fallow-ignore-next-line duplicate-export-alias
export { handler as GET, handler as POST };
