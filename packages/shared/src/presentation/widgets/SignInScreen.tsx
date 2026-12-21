import { ShieldAlert } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Button } from "@shop/core/ui";
import {
  seededPeople,
  sessionStoreFor,
  type SessionRole,
} from "../../state/session";
import "../styles/session.css";

const roleKeys: Record<SessionRole, string> = {
  customer: "Customer",
  admin: "Super admin",
  supplier: "Supplier",
};

/**
 * The one sign-in screen. Log in and sign up are the same screen, because this build has no
 * accounts to tell apart: one button signs the person in, and the screen says in as many words
 * that it is a debug shortcut, so nobody later mistakes it for authentication.
 *
 * `page` stands on its own in front of an app or a route; `prompt` sits inside a screen that
 * already has its own heading, which is the guest wall at the payment step, and takes the
 * heading level below it rather than a second h1.
 */
export function SignInScreen({
  role,
  variant = "page",
  onSignedIn,
}: {
  role: SessionRole;
  variant?: "page" | "prompt";
  /** Called after the session is written, so a caller can finish what the sign-in interrupted. */
  onSignedIn?: () => void;
}) {
  const { t, label } = useLocale();
  const person = seededPeople[role];
  const name = label(person);
  const heading = t("Log in or sign up");
  const Title: "h1" | "h2" = variant === "page" ? "h1" : "h2";
  return (
    <section className={"signin " + variant} aria-label={heading}>
      <div className="signin-card stack">
        <span className="signin-flag inline">
          <ShieldAlert size={17} aria-hidden="true" />
          {t("Debug sign-in")}
        </span>
        <Title>{heading}</Title>
        <p>
          {t(
            "One screen for both. This build has no accounts yet, so the button signs you in as {{name}}, {{role}}.",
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
            sessionStoreFor(role).getState().signIn();
            onSignedIn?.();
          }}
        >
          {t("Continue as {{name}}", { name })}
        </Button>
        <small>
          {t(
            "You stay signed in after a reload, and you can sign out at any time.",
          )}
        </small>
      </div>
    </section>
  );
}
