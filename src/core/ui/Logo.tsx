export function Logo({ href = "/" }: { href?: string } = {}) {
  return (
    <a href={href} className="logo" dir="ltr" aria-label="Kelancare">
      <img
        width="158"
        height="40"
        src="/brand/kelancare-lockup.svg"
        alt="Kelancare"
      />
      <img
        width="158"
        height="40"
        src="/brand/kelancare-lockup-white.svg"
        alt="Kelancare"
      />
    </a>
  );
}
