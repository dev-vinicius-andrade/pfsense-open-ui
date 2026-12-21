export interface InterfacesConfig {
  layout: 'cards' | 'table';
  showInOut: boolean;
  showIp: boolean;
  showStatus: boolean;
}

export const INTERFACES_DEFAULT_CONFIG: InterfacesConfig = {
  layout: 'table',
  showInOut: true,
  showIp: true,
  showStatus: true,
};
