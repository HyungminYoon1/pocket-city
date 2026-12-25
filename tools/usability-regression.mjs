// Run each check on a freshly loaded app in an isolated Playwright context.
import assert from "node:assert/strict";

export const checks = {
  async I08(page) {
    const input = page.locator("#seed");
    const original = await page.innerText("#city-name");
    await input.fill("QA-WEB-25");
    await page.click("#offers button:nth-child(2)");
    assert.equal(await input.inputValue(), "QA-WEB-25");
    assert.equal(await page.innerText("#city-name"), original);
    await page.click("#pass");
    assert.equal(await input.inputValue(), "QA-WEB-25");
    page.removeAllListeners("dialog");
    page.once("dialog", d => d.accept());
    await page.click("#apply-seed");
    await page.waitForFunction(() => document.querySelector("#city-name").textContent.includes("QA-WEB-25"));
    assert.equal(await input.inputValue(), "QA-WEB-25");
  },
};
