import type { Translator } from "@/i18n/translator";

export const pushLabels = (t: Translator) => ({
  title: t("push.title"),
  lead: t("push.lead"),
  enable: t("push.enable"),
  disable: t("push.disable"),
  test: t("push.test"),
  testSent: t("push.testSent"),
  testNone: t("push.testNone"),
  on: t("push.on"),
  denied: t("push.denied"),
  unsupported: t("push.unsupported"),
  iosInstall: t("push.iosInstall"),
  failed: t("push.failed"),
});
