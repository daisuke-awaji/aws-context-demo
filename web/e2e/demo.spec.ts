import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`${path}?speed=0.1`);
  await expect(page.getByRole("radiogroup", { name: "データの取得元" })).toHaveAttribute("aria-busy", "false");
};

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});

test("Compare: Baseline 41 件 / Context 6 件、評価を実行できる", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("button", { name: "実行", exact: true }).click();
  await expect(page.getByTestId("baseline-value")).toHaveText("41件");
  await expect(page.getByTestId("context-value")).toHaveText("6件");
  await expect(page.getByTestId("context")).toContainText("翌日から起算");
  await page.getByRole("button", { name: "Context", exact: true }).click();
  await expect(page.getByTestId("baseline")).toHaveCount(0);
  await page.getByRole("button", { name: "20 問を一括実行" }).click();
  await expect(page.getByRole("meter", { name: "+context" })).toHaveAttribute("aria-valuenow", "85");
});

test("Trace: グラフと次にやることが出る", async ({ page }) => {
  await open(page, "/trace/");
  await page.getByRole("button", { name: "影響範囲をたどる" }).click();
  await expect(page.getByTestId("node-deadline")).toBeVisible();
  await expect(page.getByTestId("metrics")).toContainText("7");
  await expect(page.getByTestId("next-actions").getByRole("listitem")).toHaveCount(3);
});

test("Access: ロールで行数とマスクが変わり、監査ログを再現できる", async ({ page }) => {
  await open(page, "/access/");
  await page.getByRole("button", { name: "実行", exact: true }).click();
  const rows = page.getByTestId("access-table").locator("tbody tr");
  await expect(rows).toHaveCount(3);
  await expect(page.getByRole("img", { name: "非表示" })).toHaveCount(3);
  await page.getByRole("button", { name: "回答の経路を再現" }).click();
  await expect(page.getByTestId("audit-steps")).toContainText("source:deny");

  await page.getByRole("radio", { name: /情報公開室/ }).click();
  await expect(rows).toHaveCount(7);
  await expect(page.getByRole("img", { name: "非表示" })).toHaveCount(0);

  await page.getByRole("radio", { name: /会計課/ }).click();
  await expect(rows).toHaveCount(3);
  await expect(page.getByTestId("access-table")).not.toContainText("管財課");
});

test("Curate: 承認すると FAQ と Compare の答えが変わり、リセットで戻る", async ({ page }) => {
  await open(page, "/curate/");
  await expect(page.getByTestId("proposal")).toContainText("レビュー待ち");
  await expect(page.getByRole("meter", { name: "+curation" })).toHaveAttribute("aria-valuenow", "0");

  await page.getByRole("button", { name: "FAQ エージェントに聞く" }).click();
  await expect(page.getByTestId("faq")).toContainText("補正の扱いに触れていない");

  await page.getByRole("button", { name: "承認して反映" }).click();
  await expect(page.getByTestId("proposal")).toContainText("承認済み");
  await expect(page.getByRole("meter", { name: "+curation" })).toHaveAttribute("aria-valuenow", "95");

  await page.getByRole("button", { name: "FAQ エージェントに聞く" }).click();
  await expect(page.getByTestId("faq")).toContainText("補正に要した日数");

  await page.getByRole("link", { name: "Compare" }).click();
  await page.getByRole("button", { name: "実行", exact: true }).click();
  await expect(page.getByTestId("context-value")).toHaveText("4件");

  await page.getByRole("button", { name: "デモの状態をリセット" }).click();
  await page.getByRole("button", { name: "実行", exact: true }).click();
  await expect(page.getByTestId("context-value")).toHaveText("6件");
});

test("LIVE: 接続先が未設定なら案内を出し、MOCK に戻せる", async ({ page }) => {
  await open(page, "/");
  await page.getByRole("radio", { name: "LIVE" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "LIVE" })).toContainText("LIVE の接続先が未設定");
  await page.getByRole("button", { name: "実行", exact: true }).click();
  await expect(page.getByTestId("context")).toContainText("NEXT_PUBLIC_LIVE_API_URL");
  await page.getByRole("button", { name: "MOCK に戻す" }).click();
  await expect(page.getByRole("radio", { name: "MOCK" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "実行", exact: true }).click();
  await expect(page.getByTestId("context-value")).toHaveText("6件");
});
