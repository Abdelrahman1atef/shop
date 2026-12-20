import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { AppSwitch, SkeletonGroup, SkeletonRows } from "@shop/core/ui";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useSettingsScreen } from "../../state/use_settings_screen";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { accents } from "@shop/shared/domain/content";
import {
  useDamagedSnapshot,
  useMigrationConflicts,
  useShop,
  useShopReload,
} from "@shop/shared/state/use_shop";

export function SettingsView() {
  const { t, number } = useLocale();
  const { send, clear } = useShop();
  const reload = useShopReload();
  const screen = useSettingsScreen();
  const settings = screen.status === "success" ? screen.settings : undefined;
  const [reset, confirm] = useState(false);
  const migration = useMigrationConflicts();
  const damaged = useDamagedSnapshot();
  const close = () => {
    confirm(false);
    clear();
  };
  return (
    <>
      <WorkspaceTitle title={t("Settings")} />
      <div className="panel stack">
        <ScreenState
          screen={screen}
          loading={
            <SkeletonGroup label={t("Loading settings…")}>
              <SkeletonRows count={4} />
            </SkeletonGroup>
          }
          errorTitle={t("We could not load the settings.")}
          onRetry={reload}
          retryLabel={t("Retry")}
        >
          {settings && (
            <>
              <div className="stack setting">
                <strong>{t("Store accent color")}</strong>
                <div className="order-filters inline accent-picker">
                  {accents.map((value) => (
                    <button
                      className="inline"
                      key={value}
                      data-accent={value}
                      aria-pressed={settings.accent === value}
                      onClick={() =>
                        send({ type: "accent", value }, "Settings updated")
                      }
                    >
                      {t(value)}
                    </button>
                  ))}
                </div>
              </div>
              {(["submissions", "review", "multiSupplierCart"] as const).map(
                (key) => {
                  const title = t(
                    key === "submissions"
                      ? "Allow supplier submissions"
                      : key === "review"
                        ? "Require admin approval"
                        : "Allow ordering from more than one supplier",
                  );
                  const enabled = settings[key];
                  return (
                    <div className="between setting" key={key}>
                      <div>
                        <strong>{title}</strong>
                        <p className="muted">
                          {t(
                            key === "submissions"
                              ? "Pausing blocks new submissions and supplier edits. Published products remain on sale."
                              : key === "review"
                                ? "Applies to products, categories and store content. When off, new submissions publish immediately. Pending changes still need a decision."
                                : "When off, a cart can hold items from one supplier only. When on, one order can carry several suppliers, each with its own delivery fee.",
                          )}
                        </p>
                      </div>
                      <AppSwitch
                        label={title}
                        checked={enabled}
                        onChange={(value) =>
                          send(
                            { type: "setting", role: "admin", key, value },
                            "Settings updated",
                          )
                        }
                      />
                    </div>
                  );
                },
              )}
            </>
          )}
        </ScreenState>
        {migration && migration.conflicts.length > 0 && (
          <div className="stack setting">
            <strong>
              {t("Migration review")} ({number(migration.conflicts.length)})
            </strong>
            <p className="muted">
              {t(
                "These records came from the previous data and the marketplace preview. Each one needs a decision before it is used.",
              )}
            </p>
            {migration.conflicts.map((conflict, index) => (
              <div className="panel stack" key={index}>
                <small>
                  <bdi>{conflict.source}</bdi> → <bdi>{conflict.target}</bdi>
                </small>
                <small className="muted">{conflict.note}</small>
                <div className="between">
                  <span>
                    {t("Kept")}: <bdi>{conflict.existing || "—"}</bdi>
                  </span>
                  <span>
                    {t("Imported")}: <bdi>{conflict.imported || "—"}</bdi>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        {damaged && (
          <div className="stack setting">
            <strong>{t("Damaged saved data")}</strong>
            <p className="muted">
              {t(
                damaged === "kept"
                  ? "The saved store could not be read when this app opened, so the samples were loaded. The damaged copy is kept under the shop.broken key in this browser's storage. Reading it back is a manual step; nothing here restores it."
                  : "The saved store could not be read and could not be copied when this app opened, so the samples were loaded. There is no copy to restore.",
              )}
            </p>
          </div>
        )}
        <button className="secondary" onClick={() => confirm(true)}>
          {t("Reset demo data")}
        </button>
        {reset && (
          <Dialog title={t("Reset demo data")} close={close}>
            <p>
              {t(
                "Replace all local products, orders, pages, settings and cart changes with the original samples?",
              )}
            </p>
            <div className="dialog-actions">
              <button className="secondary" data-autofocus onClick={close}>
                {t("Cancel")}
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (send("reset")) close();
                }}
              >
                {t("Reset all three apps")}
              </button>
            </div>
          </Dialog>
        )}
      </div>
    </>
  );
}
