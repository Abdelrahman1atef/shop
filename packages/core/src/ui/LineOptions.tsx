import { useLocale } from "../i18n";

export function LineOptions({
  options = {},
  packSize,
}: {
  options?: Record<string, string>;
  packSize?: number;
}) {
  const { t, number } = useLocale();
  if (!packSize && !Object.keys(options).length) return null;
  return (
    <small style={{ display: "block" }}>
      {packSize && (
        <strong>
          {t("Pack of")} {number(packSize)}
          {Object.keys(options).length ? " · " : ""}
        </strong>
      )}
      {Object.entries(options).map(([key, value], i) => (
        <span key={key}>
          {i > 0 && " · "}
          <bdi>{t(key) + " " + t(value)}</bdi>
        </span>
      ))}
    </small>
  );
}
