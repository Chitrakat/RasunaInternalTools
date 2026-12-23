import { signIn } from "@/auth";

export default function SignInPage() {
  return (
    <main className="auth-page">
      <section className="panel auth-panel">
        <p className="eyebrow">Rasuna</p>
        <h1>Sign in to internal operations</h1>
        <p>Use your approved company Google account.</p>
        <form action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/operations" });
        }}>
          <button className="button" type="submit">Continue with Google</button>
        </form>
      </section>
    </main>
  );
}
