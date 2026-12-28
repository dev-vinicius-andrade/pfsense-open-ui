# Parity with the pfSense web interface

**Goal:** everything that can be done in pfSense can be done in this UI.

Status on 2026-12-28, from the stock pages of pfSense CE 2.9.2, the endpoints of pfSense-pkg-RESTAPI 2.11.1 and
the calls this UI makes (the API has 267 endpoints; about 115 are called). A page listed as present is not proven
complete: compare its fields with the stock page before calling it done, as was done for the DHCP server.

## 1. The REST API supports it, the UI does not yet

Can be built now, like the rest of the UI.

| Area | Missing |
|------|---------|
| Diagnostics | Configuration history (view), pf tables, delete one ARP entry |
| Certificates | Attach a signed certificate to a pending signing request, edit an authority or revocation list |
| DNS | Resolver access lists, host override aliases (resolver and forwarder) |
| Services | DHCP server backend (ISC or Kea), saved Wake-on-LAN devices (the REST API can only send), service watchdog, one NTP time server at a time |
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
| Backup and recovery | Auto config backup, factory defaults (backup and restore go through our own endpoints, `companion/`) |
| DHCP | Empty lease times on an extra pool or static mapping (the API stores 7200 / 86400 instead; the UI copies the server's) |
| DHCPv6 | DHCPv6 server and relay, router advertisements, DHCPv6 leases |
| Interfaces | Assigning is covered; PPP, QinQ, GIF, wireless |
| Services | Captive portal and vouchers, dynamic DNS, RFC 2136, check IP, SNMP, UPnP, IGMP proxy, PPPoE server, NTP ACLs, GPS and PPS |
| VPN | L2TP, IPsec mobile clients, pre-shared keys and advanced settings |
| Firewall | NPt, alias import |
| Diagnostics | Packet capture, traceroute, port test, DNS lookup, sockets, SMART, state summary, system activity, file editor |
| System | Advanced (admin access, networking, miscellaneous), update settings, patches, setup wizard |
| Status | Traffic shaper queues, monitoring (RRD) history, NTP, DNS resolver, filter reload |

Also to check field by field: user privileges, general setup, interface settings. Firewall rules still lack: separators,
multi-select, state and byte counters, the automatic rules, and the options the REST API does not have (tagged match, state
limits and timeout, source OS, IP options, reply-to, pfsync and XMLRPC sync, VLAN priority).

## 3. How to reach section 2

Decided: **companion endpoints (PHP) in `companion/`, installed by `install.sh`** into the REST API package. They
call pfSense's own functions and share the API's sign-in and privilege checks. A pfSense upgrade that reinstalls the
package removes them: run the installer again. Backup and restore is the first; the rest of section 2 follows.

## Order

1. Daily tasks in section 1: done; what is left there is in the table.
2. Field-by-field comparison of the existing pages.
3. Decide section 3, then backup and restore first.
4. Packages.
