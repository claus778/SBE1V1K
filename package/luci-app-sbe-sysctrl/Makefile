include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-sbe-sysctrl
PKG_VERSION:=1.0.0
PKG_RELEASE:=3
PKG_LICENSE:=GPL-2.0-only

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-sbe-sysctrl
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=LuCI CPU frequency scaling and PWM fan control for SBE1V1K
  DEPENDS:=+luci-base +rpcd-mod-ucode +kmod-hwmon-pwmfan
  PKGARCH:=all
endef

define Package/luci-app-sbe-sysctrl/description
  Native OpenWrt 24.10 LuCI interface and procd service for IPQ9574 CPU
  frequency scaling (cpufreq) and PWM fan thermal control on Askey SBE1V1K.
endef

define Package/luci-app-sbe-sysctrl/conffiles
/etc/config/sbe_sysctrl
endef

define Package/luci-app-sbe-sysctrl/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	/etc/init.d/sbe-sysctrl enable >/dev/null 2>&1 || true
	/etc/init.d/sbe-sysctrl restart >/dev/null 2>&1 || true
	/etc/init.d/rpcd reload >/dev/null 2>&1 || true
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
}
exit 0
endef

define Build/Compile
endef

define Package/luci-app-sbe-sysctrl/install
	$(INSTALL_DIR) $(1)/etc/config $(1)/etc/init.d $(1)/usr/libexec \
		$(1)/usr/share/rpcd/ucode $(1)/usr/share/rpcd/acl.d \
		$(1)/usr/share/luci/menu.d \
		$(1)/www/luci-static/resources/view/system \
		$(1)/www/luci-static/resources/view/status/include
	$(INSTALL_CONF) ./files/etc/config/sbe_sysctrl $(1)/etc/config/sbe_sysctrl
	$(INSTALL_BIN) ./files/etc/init.d/sbe-sysctrl $(1)/etc/init.d/sbe-sysctrl
	$(INSTALL_BIN) ./files/usr/libexec/sbe-fan-guard $(1)/usr/libexec/sbe-fan-guard
	$(INSTALL_DATA) ./files/usr/share/rpcd/ucode/sbe_sysctrl $(1)/usr/share/rpcd/ucode/sbe_sysctrl
	$(INSTALL_DATA) ./files/usr/share/rpcd/acl.d/luci-app-sbe-sysctrl.json $(1)/usr/share/rpcd/acl.d/luci-app-sbe-sysctrl.json
	$(INSTALL_DATA) ./files/usr/share/luci/menu.d/luci-app-sbe-sysctrl.json $(1)/usr/share/luci/menu.d/luci-app-sbe-sysctrl.json
	$(INSTALL_DATA) ./files/www/luci-static/resources/view/system/sbe_sysctrl.js $(1)/www/luci-static/resources/view/system/sbe_sysctrl.js
	$(INSTALL_DATA) ./files/www/luci-static/resources/view/status/include/15_sbe_sysctrl.js $(1)/www/luci-static/resources/view/status/include/15_sbe_sysctrl.js
endef

$(eval $(call BuildPackage,luci-app-sbe-sysctrl))
