// Playwright checks. Supply a fresh page at the app root for each case.
// W04 uses a context where localStorage writes fail.
import assert from "node:assert/strict";

export const checks = {
  async W04(page) {
    await page.locator('#pass').click();
    await page.locator('#turn').filter({hasText:'02'}).waitFor();
    const label = await page.locator('#record-summary').innerText();
    assert.doesNotMatch(label, /저장된 진행 있음/);
    assert.match(label, /이 탭에서만/);
    assert.ok(await page.locator('#turn-warning').isVisible());
    await page.reload();
    assert.equal(await page.locator('#turn').innerText(), '01');
  }
};
