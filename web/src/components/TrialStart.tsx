"use client";

import { useLang } from "@/lib/i18n";
import { claimTrial } from "@/lib/trial";

/** Where a wallet would be asked for, trial mode asks for one claim from its faucet instead. */
export function TrialStart() {
  const { t } = useLang();
  return (
    <>
      <p className="lede">{t("trialStart")}</p>
      <button type="button" className="btn btn-main" onClick={() => claimTrial()}>
        {t("trialClaim")}
      </button>
    </>
  );
}
