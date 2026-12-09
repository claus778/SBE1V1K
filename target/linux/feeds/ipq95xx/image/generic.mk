
define Device/qcom_alxx
        $(call Device/MultiDTBFitImage)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := AP-ALXX
	DEVICE_VARIANT :=
	BOARD_NAME := ap-alxx
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_USE_PRPLMESH_WHM), $(if $(CONFIG_DEBUG),10240k,7400k), $(if $(CONFIG_DEBUG),10240k,7168k))
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += qcom_alxx

define Device/qcom_al01-c1
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := AP-AL01-C1
	DEVICE_VARIANT := C1
	BOARD_NAME := ap-al01.1-c1
	BUILD_DTS_ipq9574-al01-c1 := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += $(if $(CONFIG_LINUX_5_4), qcom_al01-c1)

define Device/qcom_al02-c1
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := AP-AL02-C1
	DEVICE_VARIANT := C1
	BOARD_NAME := ap-al02-c1
	BUILD_DTS_ipq9574-al02-c1 := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += $(if $(CONFIG_LINUX_5_4), qcom_al02-c1)

define Device/qcom_al02-c2
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := AP-AL02-C2
	DEVICE_VARIANT := C2
	BOARD_NAME := ap-al02-c2
	BUILD_DTS_ipq9574-al02-c2 := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += $(if $(CONFIG_LINUX_5_4), qcom_al02-c2)

define Device/qcom_al02-c7
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := AP-AL02-C7
	DEVICE_VARIANT := C7
	BOARD_NAME := ap-al02.1-c7
	BUILD_DTS_ipq9574-al02-c7 := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += $(if $(CONFIG_LINUX_5_4), qcom_al02-c7)

define Device/qcom_rdp433
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := RDP433
	DEVICE_VARIANT := AP-AL02-C4
	BOARD_NAME := ap-al02.1-c4
	BUILD_DTS_ipq9574-rdp433 := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += qcom_rdp433

define Device/prpl_freedom
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Prpl
	DEVICE_MODEL := Freedom
	DEVICE_VARIANT :=
	BOARD_NAME := prpl-freedom
	BUILD_DTS_ipq9574-freedom := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += prpl_freedom

define Device/qcom_db-al01-c2
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Qualcomm Technologies, Inc.
	DEVICE_MODEL := DB-AL01-C2
	DEVICE_VARIANT := DB-AL01-C2
	BOARD_NAME := db-al01-c2
	BUILD_DTS_ipq9574-db-al01-c2 := 1
	SOC := ipq9574
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),8680k,7000k)
	IMAGE_SIZE := 25344k
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += qcom_db-al01-c2


# SBE1V1K (Askey RTQ7300T) port with QSDK 14 NSS + Wi-Fi 7 + Argon + TurboACC + iStore
define Device/askey_sbe1v1k
	$(call Device/FitImageLzma)
	DEVICE_VENDOR := Askey
	DEVICE_MODEL := SBE1V1K
	DEVICE_ALT0_VENDOR := Askey
	DEVICE_ALT0_MODEL := RTQ7300T
	DEVICE_ALT1_VENDOR := Spectrum
	DEVICE_ALT1_MODEL := SBE1V1K
	BOARD_NAME := sbe1v1k
	SOC := ipq9574
	SUPPORTED_DEVICES := askey,sbe1v1k orangeyoo,sbe1v1k
	DEVICE_DTS_DELIMITER := @
	DEVICE_DTS_CONFIG := conf@1
	KERNEL_LOADADDR := 0x42000000
	KERNEL_INSTALL := 1
	KERNEL_SIZE := $(if $(CONFIG_DEBUG),34816k,32768k)
	IMAGE_SIZE := 1g
	DEVICE_PACKAGES := kmod-ath12k orangeyoo-sbe1v1k-firmware-qcn9224 \
		orangeyoo-sbe1v1k-bdf sbe-pppoe-padt sbe1v1k-fixes \
		luci-app-sbe-sysctrl \
		kmod-hwmon-pwmfan kmod-leds-pwm kmod-qca-nss-ecm-standard \
		-kmod-qca-nss-eip -kmod-qca-nss-eip-crypto -kmod-qca-nss-eip-ipsec \
		-kmod-ata-core -kmod-ata-ahci -kmod-ata-ahci-platform \
		-dnsmasq-dhcpv6 dnsmasq-full -mwan3 -syslog-ng \
		luci-theme-argon luci-app-argon-config \
		luci-app-turboacc luci-i18n-turboacc-zh-cn \
		luci-app-store \
		luci-i18n-base-zh-cn luci-i18n-firewall-zh-cn \
		luci-i18n-package-manager-zh-cn \
		block-mount kmod-fs-exfat kmod-fs-xfs \
		kmod-loop fdisk lsblk blkid parted kmod-dummy kmod-netlink-diag \
		wget-ssl
	IMAGE/sysupgrade.bin := append-kernel | pad-to $$$$(KERNEL_SIZE) | append-rootfs | pad-rootfs | append-metadata
endef
TARGET_DEVICES += askey_sbe1v1k
