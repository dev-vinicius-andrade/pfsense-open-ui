export const id = 'routing';
export const title = 'Gateways and routes';

export async function run(t) {
  const { ui } = t;
  await t.step('gateways show their state', {}, async () => {
    const gateways = await t.session.list('/status/gateways');
    await ui.open('/monitoring');
    const panel = ui.panel('gateways');
    await t.visible(panel, 'the gateway panel');
    const text = await panel.innerText();
    for (const gateway of gateways) if (!text.includes(gateway.name)) throw new Error(`Gateway ${gateway.name} is not shown`);
    return `${gateways.length} gateway(s) reported by the firewall, all shown`;
  });
  await t.step('create, edit and delete a gateway, gateway group or static route', {}, async () => {
    const offers = ui.main().getByRole('button', { name: /add (gateway|route)/i });
    if ((await offers.count()) > 0) throw new Error('The UI can do this now; write a test for it');
    t.gap('the UI only shows gateways; it has no page for gateway settings, gateway groups or static routes');
  });
}
