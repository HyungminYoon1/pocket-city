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
};
