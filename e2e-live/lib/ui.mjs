/** Finds the app's controls the way a person does: by what is written on them. */
export class Ui {
  constructor(recorded, urlFor) {
    this.recorded = recorded;
    this.urlFor = urlFor;
  }

  get page() {
    return this.recorded.page;
  }

  /** Opens a route; the first visit loads the app, later ones reload it so no state is carried over. */
  async open(route) {
    const url = this.urlFor(route);
    const before = this.page.url();
    await this.page.goto(url, { waitUntil: 'domcontentloaded' });
    // With the hash router a goto() between two routes does not load anything.
    if (before.split('#')[0] === url.split('#')[0] && url.includes('#')) await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.page.locator('#root > *').first().waitFor();
    await this.recorded.settle();
  }

  settle() {
    return this.recorded.settle();
  }

  panel(id) {
    return this.page.locator(`[data-panel-id="${id}"]`).first();
  }

  dialog() {
    return this.page.getByRole('dialog').last();
  }

  main() {
    return this.page.getByRole('main').first();
  }

  button(scope, name) {
    return scope.getByRole('button', { name, exact: typeof name === 'string' });
  }

  /** The form control with this label. Some selects are not linked to their label, so go by its text. */
  control(scope, label) {
    const text = new RegExp(`^${escape(label)}\\s*\\*?$`);
    return scope
      .locator('.MuiFormControl-root')
      .filter({ has: this.page.locator('.MuiInputLabel-root').filter({ hasText: text }) })
      .last();
  }

  async fill(scope, label, value) {
    await this.control(scope, label).locator('input:not([type="hidden"]), textarea:not([aria-hidden])').first().fill(String(value));
  }

  async choose(scope, label, option) {
    await this.control(scope, label).getByRole('combobox').first().click();
    const list = this.page.getByRole('listbox').last();
    await list.getByRole('option', { name: option, exact: typeof option === 'string' }).first().click();
    await list.waitFor({ state: 'hidden' });
  }

  /** Options of a select, as shown. */
  async options(scope, label) {
    const combobox = this.control(scope, label).getByRole('combobox').first();
    await combobox.click();
    const list = this.page.getByRole('listbox').last();
    await list.waitFor();
    const texts = await list.getByRole('option').allInnerTexts();
    await this.page.keyboard.press('Escape');
    await list.waitFor({ state: 'hidden' });
    return texts;
  }

  async toggle(scope, label, on) {
    const input = scope
      .locator('.MuiFormControlLabel-root')
      .filter({ hasText: new RegExp(`^${escape(label)}$`) })
      .locator('input')
      .first();
    if ((await input.isChecked()) !== on) await input.click();
  }

  row(scope, text) {
    return scope.locator('tbody tr').filter({ hasText: text }).first();
  }

  /** Presses the button that saves, and waits until the dialog is gone. */
  async submit(dialog, name) {
    await this.button(dialog, name).click();
    const deadline = Date.now() + 60_000;
    let idleSince = Date.now();
    while (await dialog.isVisible()) {
      if (this.recorded.pending.size > 0) idleSince = Date.now();
      // Nothing is being sent and the form is still there: it does not accept its values.
      if (Date.now() - idleSince > 4_000 || Date.now() > deadline) {
        const errors = await dialog.locator('.MuiFormHelperText-root.Mui-error, .MuiAlert-message').allInnerTexts().catch(() => []);
        const said = [...new Set(errors.map((text) => text.trim()).filter(Boolean))].join('; ');
        throw new Error(`The form did not close after "${name}"${said ? `; it says: ${said}` : ' and gives no reason'}`);
      }
      await this.page.waitForTimeout(100);
    }
    await this.settle();
  }

  async confirmDelete() {
    const dialog = this.dialog();
    await this.submit(dialog, 'Delete');
  }

  /** Applies pending changes when the page offers it. Returns whether it did. */
  async apply(scope, name = /^apply changes$/i) {
    const button = scope.getByRole('button', { name }).first();
    if (!(await button.isVisible().catch(() => false))) return false;
    await button.click();
    await this.settle();
    return true;
  }

  /** Leaves whatever a failed step left open. */
  async reset() {
    for (let i = 0; i < 3 && (await this.page.getByRole('dialog').count()) > 0; i += 1) await this.page.keyboard.press('Escape');
  }
}

export const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
