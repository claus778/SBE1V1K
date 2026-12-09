include $(TOPDIR)/rules.mk

PKG_NAME:=sbe1v1k-fixes
PKG_VERSION:=1.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/sbe1v1k-fixes
  SECTION:=utils
  CATEGORY:=Utilities
  TITLE:=Hardware, NSS PPE offload, and Wi-Fi stability fixes for Askey SBE1V1K
  DEPENDS:=@TARGET_ipq95xx
  PKGARCH:=all
endef

define Package/sbe1v1k-fixes/description
  Essential SBE1V1K (Askey RTQ7300T / IPQ9574 + 3x QCN9224) runtime fixes:
  - Per-unit wired MAC assignment from 0:ART (prevents random MACs on reboot)
  - Keep QSDK NSS ECM/PPE as sole offload owner (prevents fw4/turboacc
    flowtable from pre-empting PPE hardware offload)
  - Keep TCP CUBIC as default congestion control (avoids BBR Wi-Fi TCP drop)
  - Prevent kernel LED trigger from clobbering QCA8081 PHY LEDs
  - MLO single-wiphy radio layout and OWE companion consistency guard
  - Unformatted rootfs_data ext4 self-heal on first boot
endef

define Build/Compile
endef

define Package/sbe1v1k-fixes/install
	$(INSTALL_DIR) $(1)/etc/sysctl.d $(1)/etc/uci-defaults $(1)/etc/init.d
	$(INSTALL_DATA) ./files/etc/sysctl.d/13-sbe-tcp-cubic.conf $(1)/etc/sysctl.d/
	$(INSTALL_BIN) ./files/etc/init.d/sbe-wifi-guard $(1)/etc/init.d/
	$(INSTALL_BIN) ./files/etc/uci-defaults/95-sbe-wifi-mlo-layout $(1)/etc/uci-defaults/
	$(INSTALL_BIN) ./files/etc/uci-defaults/99-factory-led $(1)/etc/uci-defaults/
	$(INSTALL_BIN) ./files/etc/uci-defaults/99-factory-wired-mac $(1)/etc/uci-defaults/
	$(INSTALL_BIN) ./files/etc/uci-defaults/99-ppe-offload-owner $(1)/etc/uci-defaults/
	$(INSTALL_BIN) ./files/etc/uci-defaults/99-z-overlay-selfheal $(1)/etc/uci-defaults/
endef

$(eval $(call BuildPackage,sbe1v1k-fixes))
