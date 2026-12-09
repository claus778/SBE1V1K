#!/bin/sh
# Update/index OpenWrt 24.10 + QCA QSDK 14 feeds, apply SBE1V1K feed patches,
# and install QCA NSS / Wi-Fi 7 (ath12k PPE-DS) / hostapd package overrides.
#
# Usage: ./scripts/sbe1v1k-feeds.sh [--update]
set -eu
cd "$(dirname "$0")/.."

FORCE_UPDATE=0
if [ "${1:-}" = "--update" ]; then
	FORCE_UPDATE=1
fi

NEED_CLONE=0
for feed in packages luci routing telephony; do
	[ -d "feeds/$feed/.git" ] || NEED_CLONE=1
done

# Reset local tracked changes in git-backed feeds so feed updates and stacked
# sbe-patches always apply cleanly from a known state.
for feed in packages luci routing telephony; do
	if [ -d "feeds/$feed/.git" ]; then
		git -C "feeds/$feed" checkout -q -- . || true
		git -C "feeds/$feed" clean -qfdx || true
	fi
done

if [ "$FORCE_UPDATE" = 1 ] || [ "$NEED_CLONE" = 1 ]; then
	./scripts/feeds update -a
fi

for feed in packages luci; do
	d="feeds/$feed"
	pdir="sbe-patches/feeds/$feed"
	[ -d "$d" ] && [ -d "$pdir" ] || continue
	for p in "$pdir"/*.patch; do
		[ -f "$p" ] || continue
		patch -d "$d" -p1 -s --no-backup-if-mismatch < "$p"
		echo "feeds: $feed <- $(basename "$p")"
	done
done

./scripts/feeds update -i -a
./scripts/feeds install -a

# QCA QSDK 14 feed overrides for IPQ9574 NSS + Wi-Fi 7 (ath12k PPE-DS + QCA hostapd)
./scripts/feeds install -f -p qca_wlan_open mac80211 wifi-scripts
./scripts/feeds install -f -p qca_nss qca-nss-dp qca-ssdk
./scripts/feeds install -f -p qca_hostapd hostapd
