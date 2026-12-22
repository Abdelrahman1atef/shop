import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Button } from "@shop/core/ui";
import { seededPeople, sessionStoreFor, type SessionRole } from "../../state/session";
import "../styles/session.css";

const roleKeys: Record<SessionRole, string> = {
  customer: "Customer",
  admin: "Super admin",
  supplier: "Supplier",
};

/**
 * The one sign-in screen.
 *
 * For a customer it is real: log in or sign up against the API, with the error the server
 * returns printed on the form rather than a generic failure. For the staff apps it is still the
 * seeded debug card until supplier sign-in (F1.2) and admin sign-in with its second factor
 * (F1.3) land, and it says so on the card rather than pretending.
 *
 * `page` stands on its own in front of an app or a route; `prompt` sits inside a screen that
 * already has its own heading, which is the guest wall at the payment step, and takes the
 * heading level below it rather than a second h1.
 */
export function SignInScreen({
  role,
  variant = "page",
  initialMode = "login",
  onSignedIn,
}: {
  role: SessionRole;
  variant?: "page" | "prompt";
  /** A direct link to sign-up opens the form in that mode. */
  initialMode?: "login" | "signup";
  /** Called after the session is written, so a caller can finish what the sign-in interrupted. */
  onSignedIn?: () => void;
}) {
  const { t } = useLocale();
  const heading = t("Log in or sign up");
  const Title: "h1" | "h2" = variant === "page" ? "h1" : "h2";

  if (role === "supplier") {
    return <SupplierSignIn Title={Title} heading={t("Supplier sign in")} onSignedIn={onSignedIn} />;
  }
  if (role !== "customer") {
    return (
      <StaffSignIn
        role={role}
        Title={Title}
        heading={heading}
        onSignedIn={onSignedIn}
      />
    );
  }
  return (
    <CustomerSignIn
      Title={Title}
      heading={heading}
      onSignedIn={onSignedIn}
      variant={variant}
      initialMode={initialMode}
    />
  );
}

function CustomerSignIn({
  Title,
  heading,
  onSignedIn,
  variant,
  initialMode,
}: {
  Title: "h1" | "h2";
  heading: string;
  onSignedIn?: () => void;
  variant: "page" | "prompt";
  initialMode: "login" | "signup";
}) {
  const { t } = useLocale();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (mode === "signup" && password !== confirm) {
      // A client check only: the server takes one password, so the confirmation never travels.
      setError(t("The passwords do not match."));
      return;
    }
    setBusy(true);
    try {
      const store = sessionStoreFor("customer").getState();
      if (mode === "login") await store.signIn(email.trim(), password);
      else await store.signUp({ name: name.trim(), email: email.trim(), phone: phone.trim(), password });
      onSignedIn?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  }

  const fields = (
    <>
      {mode === "signup" && (
        <label className="field">
          <span>{t("Name")}</span>
          <input
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            minLength={2}
          />
        </label>
      )}
      <label className="field">
        <span>{t("Email")}</span>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </label>
      {mode === "signup" && (
        <label className="field">
          <span>{t("Phone number")}</span>
          <input
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
        </label>
      )}
      <label className="field">
        <span>{t("Password")}</span>
        <input
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          minLength={1}
        />
      </label>
      {mode === "signup" && (
        <label className="field">
          <span>{t("Confirm password")}</span>
          <input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
            minLength={1}
          />
        </label>
      )}
    </>
  );

  const actions = (
    <>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <Button variant="primary" size="lg" block type="submit" disabled={busy}>
        {mode === "login" ? t("Sign in") : t("Create account")}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        block
        type="button"
        className="auth-switch"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setError("");
        }}
      >
        {mode === "login" ? t("Create an account") : t("I already have an account")}
      </Button>
    </>
  );

  // The page variant is the auth layout's own form; the prompt variant is the guest wall inside
  // checkout, which keeps the card it was designed as.
  if (variant === "page") {
    return (
      <form className="auth-form" aria-label={heading} onSubmit={submit}>
        <Title>{mode === "login" ? t("Welcome back") : t("Create your account")}</Title>
        <p className="auth-lede">
          {mode === "login"
            ? t("Sign in to see your orders, lists and saved addresses.")
            : t("One account for ordering from every seller in the shop.")}
        </p>
        {fields}
        {actions}
      </form>
    );
  }

  return (
    <section className={"signin " + variant} aria-label={heading}>
      <form className="signin-card stack" onSubmit={submit}>
        <Title>{heading}</Title>
        {fields}
        {actions}
      </form>
    </section>
  );
}

function StaffSignIn({
  role,
  Title,
  heading,
  onSignedIn,
}: {
  role: SessionRole;
  Title: "h1" | "h2";
  heading: string;
  onSignedIn?: () => void;
}) {
  const { t, label } = useLocale();
  const person = seededPeople[role];
  const name = label(person);
  return (
    <section className={"signin " + "page"} aria-label={heading}>
      <div className="signin-card stack">
        <span className="signin-flag inline">
          <ShieldAlert size={17} aria-hidden="true" />
          {t("Debug sign-in")}
        </span>
        <Title>{heading}</Title>
        <p>
          {t(
            "Staff sign-in is not built yet. This button signs you in as {{name}}, {{role}}, so the workspace can be used meanwhile.",
            { name, role: t(roleKeys[role]) },
          )}
        </p>
        <p className="signin-note" role="note">
          {t(
            "Debug shortcut: no password, no email and no verification. Nothing here is secure, and it is not real authentication.",
          )}
        </p>
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => {
            sessionStoreFor(role).getState().signInDebug();
            onSignedIn?.();
          }}
        >
          {t("Continue as {{name}}", { name })}
        </Button>
      </div>
    </section>
  );
}

/**
 * The supplier app's sign-in: a real form, because a supplier is invited by an administrator and
 * sets a password from that invitation. There is no sign-up here on purpose — an account exists
 * only because somebody at the shop created the invitation.
 */
function SupplierSignIn({
  Title,
  heading,
  onSignedIn,
}: {
  Title: "h1" | "h2";
  heading: string;
  onSignedIn?: () => void;
}) {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Off unless the person ticks it: a machine two people use must keep the short session.
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await sessionStoreFor("supplier").getState().signIn(email.trim(), password, remember);
      onSignedIn?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("Something went wrong. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="auth-form" aria-label={heading} onSubmit={submit}>
      <Title>{heading}</Title>
      <p className="auth-lede">
        {t("Use the email address an administrator invited, and the password you set.")}
      </p>
        <label className="field">
          <span>{t("Email")}</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>{t("Password")}</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={1}
          />
        </label>
      <label className="auth-remember">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
        />
        <span>{t("Keep me signed in on this device")}</span>
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
        <Button variant="primary" size="lg" block type="submit" disabled={busy}>
          {t("Sign in")}
        </Button>
      <p className="signin-hint">
        {t("You need an invitation from an administrator to sign in here.")}
      </p>
    </form>
  );
}
