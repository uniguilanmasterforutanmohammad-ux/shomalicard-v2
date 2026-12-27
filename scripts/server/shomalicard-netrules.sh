#!/usr/bin/env bash
# shomalicard-v2 platform firewall rules (docs/security-hardening.md, SEC-13).
# The app nginx (container shomalicard-v2-nginx-1) publishes 0.0.0.0:8092 and
# docker publishes that *outside* UFW. Restrict the port to internal peers:
# only the public TLS edge container (shomalicard_default bridge 172.18.0.0/16)
# and the platform network (172.22.0.0/16) may reach it.
set -euo pipefail
CHAIN="SHOMALICARD-ORIGIN"
PORTS="8092"
iptables -N "$CHAIN" 2>/dev/null || true
iptables -F "$CHAIN"
iptables -A "$CHAIN" -s 172.18.0.0/16 -j RETURN
iptables -A "$CHAIN" -s 172.22.0.0/16 -j RETURN
iptables -A "$CHAIN" -s 127.0.0.1/32 -j RETURN
iptables -A "$CHAIN" -j DROP
for P in $PORTS; do
  while iptables -C DOCKER-USER -p tcp -m conntrack --ctstate DNAT --ctorigdstport "$P" -j "$CHAIN" 2>/dev/null; do
    iptables -D DOCKER-USER -p tcp -m conntrack --ctstate DNAT --ctorigdstport "$P" -j "$CHAIN"
  done
  iptables -I DOCKER-USER 1 -p tcp -m conntrack --ctstate DNAT --ctorigdstport "$P" -j "$CHAIN"
done
