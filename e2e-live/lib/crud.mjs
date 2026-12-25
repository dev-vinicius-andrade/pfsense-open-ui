/**
 * Create, edit and delete one test object through the UI, each followed by a look at config.xml.
 *
 * @param {import('./area.mjs').Area} t
 * @param {object} spec
 * @param {string} spec.name     what a person calls it ("firewall alias")
 * @param {string} spec.entity   key in entities.mjs
 * @param {string} [spec.id]    set when the same entity is tested more than once
 * @param {string} spec.mark     text that finds its table row; stays the same when edited
 * @param {() => Promise<void>} spec.open   opens the page, with the panel ready
 * @param {() => import('@playwright/test').Locator} spec.scope  the panel holding buttons and table
 * @param {string} spec.add      button that opens the form
 * @param {string | [string, string]} spec.save   button that saves (for a new one, for an existing one)
 * @param {(dialog) => Promise<string | void>} spec.fill   fills in the new object
 * @param {object} spec.stored   expected in config.xml after creating it
 * @param {string} spec.editButton
 * @param {(dialog) => Promise<void>} spec.change
 * @param {object} spec.changed  expected in config.xml after editing it
 * @param {string} spec.deleteButton
 * @param {boolean} [spec.apply]  the page asks to apply the change afterwards
 * @param {boolean} [spec.applyWaits]  the page shows that applying goes on until the firewall is done; wait for that
 * @param {boolean} [spec.applyOnDelete]  false when a delete takes effect by itself
 * @param {string[]} [spec.needs]
 * @param {[string, string, string][]} [spec.numbers]  number fields to change one by one, each as its
 *   own test: label, new value, tag in config.xml
 * @param {() => Promise<void>} [spec.before]  more tests that need the object, run before it is deleted
 */
export async function crud(t, spec) {
  const { ui } = t;
  const [saveNew, saveOld] = Array.isArray(spec.save) ? spec.save : [spec.save, spec.save];
  const id = spec.id ?? spec.entity;

  const applied = async () => {
    if (!spec.apply) return '';
    if (!(await ui.apply(spec.scope()))) throw new Error('The page does not offer to apply the change');
    // A change saved while the firewall is still at it would be taken for applied.
    if (spec.applyWaits) await t.hidden(ui.button(spec.scope(), /^apply(ing\.\.\.| changes)$/i).first(), 'that changes are being applied', 90_000);
    return ', applied';
  };

  await t.write(`create ${spec.name}`, { id, needs: spec.needs }, async () => {
    await spec.open();
    await ui.button(spec.scope(), spec.add).first().click();
    const note = await spec.fill(ui.dialog());
    await ui.submit(ui.dialog(), saveNew);
    const stored = await t.inConfig(spec.entity, spec.stored);
    await t.visible(ui.row(spec.scope(), spec.mark), 'the new entry in its table');
    return [note, `${stored}${await applied()}`].filter(Boolean).join('; ');
  });

  await t.write(`edit ${spec.name}`, { needs: [id] }, async () => {
    await spec.open();
    await ui.button(ui.row(spec.scope(), spec.mark), spec.editButton).click();
    await spec.change(ui.dialog());
    await ui.submit(ui.dialog(), saveOld);
    return `${await t.inConfig(spec.entity, spec.changed)}${await applied()}`;
  });

  for (const [label, value, tag] of spec.numbers ?? []) {
    await t.write(`change "${label}" of ${spec.name}`, { needs: [id] }, async () => {
      await spec.open();
      await ui.button(ui.row(spec.scope(), spec.mark), spec.editButton).click();
      await ui.fill(ui.dialog(), label, value);
      await ui.submit(ui.dialog(), saveOld);
      return `${await t.inConfig(spec.entity, { [tag]: value })}${await applied()}`;
    });
  }

  if (spec.before) await spec.before();

  await t.write(`delete ${spec.name}`, { needs: [id] }, async () => {
    await spec.open();
    await ui.button(ui.row(spec.scope(), spec.mark), spec.deleteButton).click();
    await ui.confirmDelete();
    const gone = await t.notInConfig(spec.entity);
    await t.hidden(ui.row(spec.scope(), spec.mark), 'the deleted entry');
    return `${gone}${(spec.applyOnDelete === false ? '' : await applied())}`;
  });
}

/**
 * For settings there is only one of (DNS, NTP, SSH, DHCP...): changing them could cut the box off,
 * so the form is changed, its Save button must wake up, and the page is left without saving.
 */
export async function formOnly(t, { name, open, scope, save, change }) {
  await t.step(`${name}: form reacts to a change (not saved)`, {}, async () => {
    await open();
    const button = t.ui.button(scope(), save);
    if (await button.isEnabled()) throw new Error(`"${save}" is enabled before anything was changed`);
    await change(scope());
    await t.page.waitForTimeout(300);
    if (!(await button.isEnabled())) throw new Error(`"${save}" stays disabled after a change`);
    await open();
    return 'left without saving, on purpose: this is a live setting';
  });
}
