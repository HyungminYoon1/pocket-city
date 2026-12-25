// Run each check from the app root in a fresh Playwright browser context.
import assert from "node:assert/strict";

export const checks = {
  async N15(page) {
    await page.locator("#pass").click();
    await page.locator("#pass").click();
    const input = page.locator("#seed"), code = await input.inputValue();
    page.removeAllListeners("dialog");
    const submit = async accept => {
      const handled = new Promise((resolve, reject) => page.once("dialog", d =>
        (accept ? d.accept() : d.dismiss()).then(resolve, reject)));
      await input.fill("test-case");
      await input.press("Enter");
      await handled;
    };
    await submit(false);
    assert.equal(await input.inputValue(), code);
    await submit(true);
    await page.waitForFunction(() => document.getElementById("city-name").textContent.includes("test-case"));
    await page.locator("#pass").click();
    await page.evaluate(() => navigator.locks.request("pocket-city-v1", () => {}));
    await page.reload();
    assert.equal(await input.inputValue(), "test-case");
  },
  async G08(page) {
    await page.locator("#seed").fill("TEST2026");
    await page.locator("#apply-seed").click();
    await page.waitForFunction(() => document.getElementById("seed").value === "TEST2026");
    await page.locator(".plot.empty:enabled").nth(5).focus();
    for (const [key,turn] of [["Enter","02"],["Space","03"]]) {
      const next = await page.evaluate(() => {
        const free = Array.from(document.querySelectorAll(".plot.empty:enabled"));
        return free[free.indexOf(document.activeElement)+1].getAttribute("aria-label");
      });
      await page.keyboard.press(key);
      await page.waitForFunction(n => document.getElementById("turn").textContent === n,turn);
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute("aria-label")),next);
    }
  },
};
