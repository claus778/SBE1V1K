include $(TOPDIR)/target/linux/feeds/profiles/qsdk.mk

define Profile/SBE1V1K
	NAME:=Askey SBE1V1K / RTQ7300T (Slim NSS + Wi-Fi 7)
	PACKAGES:= \
		luci openssl-util \
		wififw_mount_script rproc-fw-mount kmod-bootconfig \
		ethtool ip-full ip-bridge tc-tiny conntrack nftables \
		kmod-nft-netdev kmod-nft-offload \
		kmod-nf-nathelper-extra kmod-nf-nathelper \
		kmod-gre6 iperf3 \
		-dnsmasq dnsmasq-full luci-app-firewall luci-app-package-manager \
		luci-proto-ipv6 luci-proto-ppp \
		kmod-ath12k wpad-mesh-openssl hostapd-utils wpa-cli wifi-scripts \
		$(NSS_COMMON) $(NSS_PPE) -kmod-qca-nss-ppe-mirror-test $(NSS_USERSPACE_OSS) \
		$(SWITCH_SSDK_NOHNAT_PKGS) $(QCA_PHY_PKGS) \
		-kmod-qcom-lnx-phy-macsec -kmod-macsec \
		$(QCA_ECM_STANDARD) kmod-qca-nss-flowmgr kmod-qca-nss-sfe \
		$(NSS_PLUGINS) $(WIFI_OPEN_NSS_PLGN_PKGS) $(ATH_CLIENT) $(EMESH_SP) \
		kmod-macvlan
endef

define Profile/SBE1V1K/Description
	Minimal Askey SBE1V1K (RTQ7300T) profile with QSDK 14 NSS hardware offload,
	PPE-DS Wi-Fi 7, and core router packages (omits lab test tools, audio, BT,
	ath11k, PON, StrongSwan, and Samba4).
endef

$(eval $(call Profile,SBE1V1K))
