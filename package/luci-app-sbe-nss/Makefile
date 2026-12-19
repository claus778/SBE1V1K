include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-sbe-nss
PKG_VERSION:=1.0.0
PKG_RELEASE:=7
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-sbe-nss
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=LuCI Qualcomm NSS/PPE/SFE/PPE-DS hardware offload monitor & control for SBE1V1K
  DEPENDS:=+luci-base +rpcd-mod-ucode +tc
  PKGARCH:=all
endef

define Package/luci-app-sbe-nss/description
  Dedicated native OpenWrt 24.10 LuCI interface for monitoring and controlling
  Qualcomm IPQ9574 NSS/PPE/SFE hardware acceleration and Wi-Fi 7 PPE-DS offload
  on Askey SBE1V1K.
endef

define Package/luci-app-sbe-nss/conffiles
/etc/config/sbe_nss
endef

define Package/luci-app-sbe-nss/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	/etc/init.d/sbe-nss enable >/dev/null 2>&1 || true
	/etc/init.d/rpcd reload >/dev/null 2>&1 || true
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
}
exit 0
endef

define Build/Compile
endef

define Package/luci-app-sbe-nss/install
	$(INSTALL_DIR) $(1)/etc/config $(1)/etc/init.d \
		$(1)/usr/share/rpcd/ucode $(1)/usr/share/rpcd/acl.d \
		$(1)/usr/share/luci/menu.d \
		$(1)/www/luci-static/resources/view/network \
		$(1)/www/luci-static/resources/view/status/include
	$(INSTALL_CONF) ./files/etc/config/sbe_nss $(1)/etc/config/sbe_nss
	$(INSTALL_BIN) ./files/etc/init.d/sbe-nss $(1)/etc/init.d/sbe-nss
	$(INSTALL_DATA) ./files/usr/share/rpcd/ucode/sbe_nss $(1)/usr/share/rpcd/ucode/sbe_nss
	$(INSTALL_DATA) ./files/usr/share/rpcd/acl.d/luci-app-sbe-nss.json $(1)/usr/share/rpcd/acl.d/luci-app-sbe-nss.json
	$(INSTALL_DATA) ./files/usr/share/luci/menu.d/luci-app-sbe-nss.json $(1)/usr/share/luci/menu.d/luci-app-sbe-nss.json
	$(INSTALL_DATA) ./files/www/luci-static/resources/view/network/sbe_nss.js $(1)/www/luci-static/resources/view/network/sbe_nss.js
	$(INSTALL_DATA) ./files/www/luci-static/resources/view/status/include/16_sbe_nss.js $(1)/www/luci-static/resources/view/status/include/16_sbe_nss.js
endef

$(eval $(call BuildPackage,luci-app-sbe-nss))
