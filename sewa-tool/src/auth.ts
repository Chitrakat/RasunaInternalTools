import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

import { usesGoogleSheets } from "@/features/operations/config";

const approvedStaffEntries = (process.env.APPROVED_STAFF_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
const approvedEmails = new Set(
  approvedStaffEntries.filter((entry) => !entry.startsWith("@")),
);
const approvedDomains = new Set(
  approvedStaffEntries.filter((entry) => entry.startsWith("@")).map((entry) => entry.slice(1)),
);

const adminEmails = new Set(
  (process.env.OPERATIONS_ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
  ],
  callbacks: {
    async signIn({ user, profile }) {
      const email = (user.email || profile?.email || "").toLowerCase();
      const domain = email.split("@")[1] || "";
      return Boolean(email && (approvedEmails.has(email) || approvedDomains.has(domain)));
    },
    async jwt({ token, user }) {
      if (user?.email) {
        token.email = user.email.toLowerCase();
        token.role = adminEmails.has(user.email.toLowerCase()) ? "admin" : "staff";
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.email) {
        session.user.email = token.email;
        session.user.role = token.role === "admin" ? "admin" : "staff";
      }
      return session;
    },
  },
  pages: {
    signIn: "/sign-in",
  },
});

export function operationsAuthEnabled() {
  return usesGoogleSheets() || process.env.OPERATIONS_AUTH_REQUIRED === "true";
}
