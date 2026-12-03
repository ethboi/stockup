"use client";

import { useLang } from "@/lib/i18n";
import { useWallets } from "@/lib/wallets";

/**
 * What a page shows a visitor with no wallet yet. Where the build has a guest
 * wallet, trying it with test dollars is the main button, one tap from using
 * the app; connecting a wallet of one's own comes second.
 */
export function GuestStart({ onWallet }: { onWallet: () => void }) {
  const { t } = useLang();
  const { choices, open, isPending } = useWallets();
  const guest = choices.find((c) => c.main);

  if (!guest) {
    return (
      <button type="button" className="btn btn-main" onClick={onWallet}>
        {t("connect")}
      </button>
    );
  }

  return (
    <div className="guest-start">
      <button
        type="button"
        className="btn btn-main"
        disabled={isPending}
        onClick={() => open(guest.connector)}
      >
        {t("tryTestDollars")}
      </button>
      <p className="guest-start-note">{t("tryTestDollarsNote")}</p>
      <button type="button" className="btn" onClick={onWallet}>
        {t("connectOwn")}
      </button>
    </div>
  );
}
