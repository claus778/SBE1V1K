#!/bin/sh
# Update OpenWrt 24.10 + QCA QSDK 14 feeds, apply SBE1V1K feed patches, and
# install QCA NSS / Wi-Fi 7 (ath12k PPE-DS) / hostapd package overrides.
set -eu
cd "$(dirname "$0")/.."

# Ensure previously applied sbe-patches don't block git pull during feeds update
for feed in packages luci routing telephony; do
	if [ -d "feeds/$feed/.git" ]; then
		git -C "feeds/$feed" checkout -q -- . || true
	fi
done

./scripts/feeds update -a

for feed in packages luci; do
	d="feeds/$feed"
	pdir="sbe-patches/feeds/$feed"
	[ -d "$d" ] && [ -d "$pdir" ] || continue
	for p in "$pdir"/*.patch; do
		[ -f "$p" ] || continue
		if patch -d "$d" -p1 -R --dry-run -s < "$p" >/dev/null 2>&1; then
			echo "feeds: $feed already has $(basename "$p")"
		elif patch -d "$d" -p1 --dry-run -s < "$p" >/dev/null 2>&1; then
			patch -d "$d" -p1 -s --no-backup-if-mismatch < "$p"
			echo "feeds: $feed <- $(basename "$p")"
		else
			echo "feeds: WARNING $(basename "$p") did not apply cleanly to $feed (upstream may have changed); skipping" >&2
		fi
	done
done

./scripts/feeds update -i -a
./scripts/feeds install -a

# QCA QSDK 14 feed overrides for IPQ9574 NSS + Wi-Fi 7 (ath12k PPE-DS + QCA hostapd)
./scripts/feeds install -f -p qca_wlan_open mac80211 wifi-scripts
./scripts/feeds install -f -p qca_nss qca-nss-dp qca-ssdk
./scripts/feeds install -f -p qca_hostapd hostapd
