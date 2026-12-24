export const id = 'preferences';
export const title = 'UI Preferences';

/** These live in the test browser only; the user's own preferences are not touched. */
export async function run(t) {
  const { ui, page } = t;
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const mode = (name) => ui.main().getByRole('button', { name }).first();

  await t.step('switch between light and dark', { id: 'theme' }, async () => {
    await ui.open('/ui-preferences?tab=appearance');
    await mode('Light mode').click();
    await page.waitForTimeout(500);
    const light = await background();
    await mode('Dark mode').click();
    await page.waitForTimeout(500);
    const dark = await background();
    if (light === dark) throw new Error('Light and dark look the same');
    return `${light} and ${dark}`;
  });
  await t.step('a preference survives a reload', { needs: ['theme'] }, async () => {
    const other = (await mode('Dark mode').getAttribute('aria-pressed')) === 'true' ? 'Light mode' : 'Dark mode';
    await mode(other).click();
    await page.waitForTimeout(700);
    const before = await background();
    await ui.open('/ui-preferences?tab=appearance');
    if ((await mode(other).getAttribute('aria-pressed')) !== 'true') throw new Error(`"${other}" is not selected any more`);
    if ((await background()) !== before) throw new Error('The colours changed after the reload');
    return `"${other}" kept`;
  });
  await t.step('customize a page and cancel', {}, async () => {
    await ui.open('/dashboard');
    await page.getByRole('button', { name: 'customize page layout' }).first().click();
    const done = page.getByRole('button', { name: 'Done, exit edit mode' });
    await t.visible(done, 'the editing tools');
    await page.getByRole('button', { name: 'Cancel', exact: true }).first().click();
    await t.hidden(done, 'the editing tools after Cancel');
  });
}
