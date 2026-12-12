#!/bin/bash
# One-step build script for Askey SBE1V1K (RTQ7300T) on mainline OpenWrt 24.10
# with QSDK 14 NSS hardware acceleration, Wi-Fi 7 (ath12k PPE-DS), Argon,
# TurboACC, and iStore.
#
# Usage: ./scripts/sbe1v1k-build.sh [-j N]
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(id -u)" -eq 0 ] && [ -z "${FORCE_UNSAFE_CONFIGURE:-}" ]; then
	export FORCE_UNSAFE_CONFIGURE=1
fi

JOBS=$(nproc)
while [ $# -gt 0 ]; do
	case "$1" in
		-j) JOBS="$2"; shift 2 ;;
		-j*) JOBS="${1#-j}"; shift ;;
		*) echo "Usage: $0 [-j N | -jN]" >&2; exit 2 ;;
	esac
done

echo "[sbe1v1k] 1/4: Updating feeds, applying SBE1V1K patches, installing QCA overrides..."
./scripts/sbe1v1k-feeds.sh

echo "[sbe1v1k] 2/4: Refreshing target/package metadata and generating .config..."
rm -f tmp/.targetinfo tmp/.config-target.in tmp/info/.targetinfo-*
make prepare-tmpinfo
cp configs/sbe1v1k.config .config
make defconfig

echo "[sbe1v1k] 3/4: Downloading sources (-j${JOBS})..."
make -j"${JOBS}" download

echo "[sbe1v1k] 4/4: Building firmware (-j${JOBS})..."
make -j"${JOBS}" world BUILD_LOG=1

echo "[sbe1v1k] Build complete! Images in: bin/targets/ipq95xx/generic/"
ls -lh bin/targets/ipq95xx/generic/*sbe1v1k* 2>/dev/null || true
