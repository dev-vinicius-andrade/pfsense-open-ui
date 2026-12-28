# Parity with the pfSense web interface

**Goal:** everything that can be done in pfSense can be done in this UI.

Status on 2026-12-28, from the stock pages of pfSense CE 2.9.2, the endpoints of pfSense-pkg-RESTAPI 2.11.1 and
the calls this UI makes (the API has 267 endpoints; about 115 are called). A page listed as present is not proven
complete: compare its fields with the stock page before calling it done, as was done for the DHCP server.

## 1. The REST API supports it, the UI does not yet

Can be built now, like the rest of the UI.

| Area | Missing |
|------|---------|
| Diagnostics | Reboot, configuration history (view), pf tables, delete one ARP entry |
| Certificates | Certificate authorities (create, renew, delete), generate and renew certificates, sign requests, PKCS#12 export, revocation lists |
| DNS | Resolver domain overrides and access lists, host override aliases (resolver and forwarder) |
| Services | DHCP relay, DHCP server backend (ISC or Kea), Wake-on-LAN, service watchdog, one NTP time server at a time |
| Firewall | Traffic shaper queues and limiters |
| Routing | Default gateway, gateway group priorities |
| System | Web GUI settings (port, certificate), console, email notifications, high availability sync, authentication servers (LDAP, RADIUS) |
| Users | API keys |
| VPN | OpenVPN client-specific overrides and client export, WireGuard service settings, IPsec child SA status |
| Status | CARP, OpenVPN connections and routes, WireGuard peers, log settings |
| Packages | ACME, BIND, FreeRADIUS, HAProxy |

## 2. The REST API does not offer it

The UI needs another way to reach these (see below).

| Area | Stock pages |
|------|-------------|
| Backup and recovery | Backup and restore, auto config backup, factory defaults |
| DHCP | Empty lease times on an extra pool or static mapping (the API stores 7200 / 86400 instead; the UI copies the server's) |
| DHCPv6 | DHCPv6 server and relay, router advertisements, DHCPv6 leases |
| Interfaces | Assigning is covered; PPP, QinQ, GIF, wireless |
| Services | Captive portal and vouchers, dynamic DNS, RFC 2136, check IP, SNMP, UPnP, IGMP proxy, PPPoE server, NTP ACLs, GPS and PPS |
| VPN | L2TP, IPsec mobile clients, pre-shared keys and advanced settings |
| Firewall | NPt, alias import |
| Diagnostics | Packet capture, traceroute, port test, DNS lookup, sockets, SMART, state summary, system activity, file editor |
| System | Advanced (admin access, networking, miscellaneous), update settings, patches, setup wizard |
| Status | Traffic shaper queues, monitoring (RRD) history, NTP, DNS resolver, filter reload |

Also to check field by field: firewall rule options and ordering, user privileges, general setup, interface settings.

## 3. How to reach section 2

Not decided.

- **Companion endpoints (PHP) installed by `install.sh`:** calls pfSense's own functions, each with its own
  permission check and input validation. More work; must be kept up with pfSense releases.
- **The API's command endpoint (`/diagnostics/command_prompt`):** nothing to install, but the UI would build shell
  commands in the browser: easy to get wrong, needs a very broad privilege, and no validation on the box.

## Order

1. Daily tasks in section 1: reboot, certificates, DNS overrides, dynamic list pages for Wake-on-LAN and DHCP relay.
2. Field-by-field comparison of the existing pages.
3. Decide section 3, then backup and restore first.
4. Packages.
