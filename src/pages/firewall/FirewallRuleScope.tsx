import type { ReactNode } from 'react';
import { FirewallRuleContextProvider } from './FirewallRuleContext';
import { FirewallRuleDialogs } from './FirewallRuleDialogs';

/**
 * What a firewall rule panel needs when it is rendered outside the Firewall Rules page (tab
 * container, panel instance, custom page): its own rule context plus the dialogs that context
 * opens. Registered in panels.ts with registerPanelContext('firewall', ...).
 *
 * The rule table follows `?iface=` like on its page and otherwise shows the first interface;
 * the interface selector is the separate Interface Tabs panel.
 */
export function FirewallRuleScope({ children }: { children: ReactNode }) {
 return (
 <FirewallRuleContextProvider>
 {children}
 <FirewallRuleDialogs />
 </FirewallRuleContextProvider>
 );
}
