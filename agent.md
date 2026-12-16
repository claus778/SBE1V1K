# SBE1V1K Mainline OpenWrt 24.10 + QSDK 14 NSS / Wi-Fi 7 (`agent.md`)

> 本文档面向开发者与 AI Agent，记录本仓库（`/root/SBE1V1K.main`）在主线 OpenWrt `openwrt-24.10` 基础上针对 **Askey SBE1V1K / RTQ7300T (Spectrum WiFi 7 Router)** 所做的全部硬件适配、QSDK 14 NSS 硬件加速移植、Bug 修复、功能扩展与构建维护规范。

---

## 1. 目标硬件规格

| 项目 | 规格 |
| :--- | :--- |
| 机型 / Board | Askey SBE1V1K / RTQ7300T（`SUPPORTED_DEVICES`: `askey,sbe1v1k`, `orangeyoo,sbe1v1k`） |
| SoC / CPU | Qualcomm IPQ9574，4× Cortex-A73（7 档 OPP：936 ~ 2208 MHz，DTS 启用 CPR4 闭环调压） |
| 内存 | 2 GB RAM |
| 有线网口 | 1× 10G LAN (`eth0`)，1× 2.5G WAN (`eth1`)，2× 1G LAN (`eth2`, `eth3`) |
| 无线芯片 | 3× Qualcomm QCN9224 Wi-Fi 7（PCI ID `0x17cb:0x1109`，`ath12k` 单 wiphy 多 radio MLO：`radio0_band0` 2.4G / `radio0_band1` 5G / `radio0_band2` 6G，支持 PPE-DS） |
| 散热与风扇 | GPIO53 PWM 风扇 + GPIO40 转速检测，绑定 `top-glue-thermal`（4 档温控曲线：40 / 50 / 65 / 80 °C，支持 `CONFIG_THERMAL_WRITABLE_TRIPS=y`） |

---

## 2. 仓库与分支结构

- **主分支**：`main`（在主线 `openwrt-24.10` 基线提交 `0412ba0a13`（对应上游 `openwrt-24.10 @ c9e5cdbcb0`）上叠加 24 个精简提交，已裁去上游 17 年旧历史）
- **上游基线分支**：`openwrt-24.10`（指向 `0412ba0a13`），随时可用以下命令查看所有改动：
  ```bash
  git log --oneline openwrt-24.10..main
  git diff --stat openwrt-24.10..main
  ```
- **内核版本**：QSDK 14 Linux `6.6.116`（OpenWrt 发行版本标识 `24.10.8`，非 SNAPSHOT）
- **精简范围**：仅构建 `askey_sbe1v1k` 单机型固件（`Profile/SBE1V1K`），集成 Argon 主题、UPnP（替代不兼容的 FullCone/TurboACC）、Docker（`docker` / `dockerd` / `docker-compose` / `luci-app-dockerman`）、USTC 软件源（自动适配 `aarch64_cortex-a53` 并屏蔽无效 QCA 404 源）、iStore、自研 `luci-app-sbe-sysctrl`（CPU 调频与 PWM 风扇温控）及 `luci-app-sbe-nss`（高通 PPE/PPE-DS 硬件加速监控与 TCP CUBIC/BBR 切换），不包含 TurboACC / PassWall / OpenClash / Samba4 / StrongSwan / PON / MACsec / 音频 / 蓝牙 / 实验室测试工具。
- **实测产物**：`openwrt-24.10.8-r0+29343-180b4e0d80-ipq95xx-generic-askey_sbe1v1k-squashfs-sysupgrade.bin`（约 50 MB）

---

## 3. 核心改动清单（按模块归类）

### 3.1 QSDK 14 内核、NSS 硬件加速与目标平台
- `target/linux/feeds/ipq95xx/`：移植 IPQ9574 / SBE1V1K DTS、内核 6.6.116 补丁、精简 `Profile/SBE1V1K`（`profiles/qsdk.mk`）与 `Device/askey_sbe1v1k`（`image/generic.mk`）。
- `target/linux/feeds/ipq95xx/config-6.6`：启用 `CONFIG_CPU_FREQ_GOV_SCHEDUTIL=y` 与 `CONFIG_CC_OPTIMIZE_FOR_PERFORMANCE=y`（`-O2` 性能优先编译），显式设置 `# CONFIG_UCLAMP_TASK is not set` 避免 `syncconfig` 非交互阻塞，并关闭内核 DWARF 调试符号（`CONFIG_DEBUG_INFO_NONE=y`）加快内核编译。
- `qca/feeds/nss/clients/qca-nss-ecm/Makefile`：将大内存（2 GB）设备的 `net.netfilter.nf_conntrack_max` 默认上限提升至 `131072`。
- `qca/feeds/wlan-open/mac80211/files/lib/smp_affinity_settings.sh` & `qca/feeds/nss/clients/qca-nss-ppe-ds/files/qca-nss-ppe-ds.init`：将 `askey,sbe1v1k` / `orangeyoo,sbe1v1k` / `sbe1v1k` 加入 `ap-al02-c4`（PCIe 1/2/3 三颗 QCN9224/9274）四核中断绑核分支，修复 `enable_affinity_ds()` 兼容 `ppe_ds_enable` 返回 `Y`/`1`，并为 SBE1V1K 将 3 颗 Wi-Fi 7 射频的 PPE-DS 中断与 REO/TCL/RXDESC 均摊到 CPU1/CPU2/CPU3（CPU0 留给控制面与 EDMA ring0）。
- `qca/feeds/nss/base/qca-nss-dp/files/qca-nss-dp.init`、`02_skb_recycler`、`zz-99-sbe-10g.conf`、`98-sbe-opkg-sync`、`99-sbe-sysctl-migrate`、`25-sbe-noqueue`、`sbe-10g-offload`、`sbe-mesh-accel`、`platform.sh`：EDMA RPS 4 核全开；2 GB 内存机型 SKB 回收池扩容至 `4096/1024`（并在保留配置升级时自动迁移）；`zz-99-sbe-10g.conf` 排在 `hostapd.conf`/`qca-nss-ecm.conf` 之后确保 16 MB 最大 / 1 MB 默认 Socket 缓冲区（QUIC/UDP/WireGuard）、256 KB TCP 初始窗口、关闭 `tcp_slow_start_after_idle`、开启 `tcp_tw_reuse`/TFO、ARP/NDP 邻居表 4096 扩容、`nf_conntrack_max=131072` 与半关闭状态快速回收，`99-sbe-sysctl-migrate` 同时将 `dnsmasq` 缓存扩容至 `10000`；`98-sbe-opkg-sync` 配合 `platform.sh` 在保留配置升级后自动把 `/overlay/upper/usr/lib/opkg/status` 与 `/rom` 对齐，消除已移除内建包的 `.list` 缺失报错并补齐新内建包；`25-sbe-noqueue` 与 `sbe-10g-offload` 覆盖 `eth0~3`、`eth*.*` VLAN 子接口与 `pppoe-*` 确保 PPE 硬件卸载生效；`sbe-mesh-accel` 无条件关闭 `sfe_fast_xmit_enable=0` 以保障 `ath12k` Wi-Fi 7 稳定性。
- `qca/`：引入 QSDK 14 NSS/PPE/SFE/ECM/SSDK、Wi-Fi 7 (`ath12k` PPE-DS + QCA `hostapd`/`wifi-scripts`) 以及 `qca/src/u-boot-2025`（供 `sysupgrade-helper` 使用）。
- `package/firmware/orangeyoo-sbe1v1k-firmware-qcn9224` & `orangeyoo-sbe1v1k-bdf`：QCN9224 无线固件与 BDF 校准数据。
- `package/kernel/nat46/`：升级至 `2025-11-04` 并补齐 QSDK MAP-T API 与 staging 头文件，满足 `qca-nss-ppe` 依赖。
- `qca/src/nss/clients/qca-nss-ae-clients/clients/l2tp/nss_ppe_l2tp.c`：补充 `#include <linux/ip.h>` 与 `#include <linux/if_arp.h>`，修复 `CONFIG_XFRM=n` 时编译失败。

### 3.2 构建系统修复与提速
- `include/local-development.mk`：将 `PKG_REV` 从递归展开 `=` + 全仓 `git describe --dirty` 改为立即求值 `:=` + 按包目录 `git log -1 --format=%h --abbrev=7 -- .`。消除并行 `make -j` 时 `PKG_BUILD_DIR` 竞态（曾导致 `qca-nss-macsec` 找不到构建目录），同时将单包 Makefile 解析 CPU 开销降低 ~100 倍，且修改 LuCI/配置不再触发全部 73 个 QCA 包重编。
- `include/target.mk` & `toolchain/kernel-headers/Makefile`：针对 `ipq95xx` 在 `kernel-build` 前清空通用 `GENERIC_*` 补丁目录，避免主线 generic 6.6 补丁与 QSDK 6.6.116 冲突。
- `scripts/rstrip.sh`：保护空的 `MOD_SIGN_CMD`，消除 `.ko` 模块 strip 阶段的 `Permission denied` 报错。
- `qca/feeds/wlan-open/mac80211/Makefile`：自动探测 `spatch` 并保护空的 `EXT_KERNEL_DIR`。
- `package/devel/perf/Makefile`：传入 `NO_JEVENTS=1` 与 `NO_LIBTRACEEVENT=1` 兼容 QSDK 6.6.116。
- `scripts/sbe1v1k-feeds.sh` & `scripts/sbe1v1k-build.sh`：一键管理 feeds 索引、补丁哈希缓存（`feeds/.sbe-patches.stamp`）、QCA override 安装、`.config` 生成与编译（支持 `-j N` / `-jN`）。

### 3.3 Feed 补丁（`sbe-patches/feeds/`，由 `sbe1v1k-feeds.sh` 自动应用）
- `sbe-patches/feeds/luci/0003-wireless-fix-freq-txpower-display.patch`：修复 LuCI 无线概览/配置页对 `0 GHz` / `null dBm` 的显示异常，按频段过滤 HT/HE/EHT 频宽选项，`getRadioBand()` 增加 UCI `band` 回退。
- `sbe-patches/feeds/packages/0004-mosquitto-update-2.0.23-hash.patch`：更新上游重打包后的 `mosquitto` 2.0.23 SHA256 哈希。
- `sbe-patches/feeds/packages/0005-samba4-fix-memset_explicit-call.patch`：修复新版本 glibc 宿主机编译 Samba4 host 工具时的 C23 `memset_explicit` 3 参数冲突。

### 3.4 Wi-Fi 7 / LuCI 显示与 2.4GHz 40MHz 修复
- `package/network/utils/iwinfo/patches/120-multi-radio-mlo-freq-txpower.patch`：
  - 解析 `NL80211_ATTR_MLO_LINKS` 获取真实频率、中心频点、信道宽度与发射功率（缺失时返回 `-1` 而非伪造 `0 dBm`）。
  - 修复 `nl80211_channel2freq()` 根据 `op_class`（131..137）/ UCI `band` 计算频率（修复 5 GHz 36 信道误显示为 6.130 GHz 以及 6 GHz 233 信道边界）。
  - 修复 `nl80211_phy2ifname()` / `nl80211_get_txpwrlist()` / `nl80211_get_freqlist()` 对单 wiphy 多 radio (`NL80211_ATTR_WIPHY_RADIOS` / `NL80211_ATTR_VIF_RADIO_MASK`) 的隔离与按 MHz 匹配。
- `package/network/utils/iwinfo/patches/130-add-qcn9224-device-id.patch`：在 `devices.txt` 注册 `0x17cb:0x1109` → `Qualcomm QCN9224/9274`，替换默认的 `Generic MAC80211`。
- `qca/feeds/wlan-open/mac80211/wifi-scripts/files/lib/netifd/wireless/mac80211.sh`：修复 2.4 GHz `EHT40` / `HE40` 下 `channel=auto` 写入非法 `vht_oper_centr_freq_seg0_idx=-2` 以及部分信道中心频点错位导致无法协商 40 MHz 的问题。

### 3.5 原生性能、温控与高通硬件加速监控插件（`package/luci-app-sbe-sysctrl/` & `package/luci-app-sbe-nss/`）
- `package/luci-app-sbe-sysctrl/`：纯 OpenWrt 24.10 LuCI JS + `rpcd-ucode` 实现（无 Lua 依赖），菜单位于 **系统 → CPU 调频与风扇**，并在 **状态 → 概览** 挂载实时状态卡片（`15_sbe_sysctrl.js`）。
  - 支持 CPU 调频策略切换（默认 `schedutil`，支持 `ondemand`/`performance`/`conservative`/`powersave`/`userspace`，内置自动回退与 OEM `ondemand` 参数）、最小/最大频率限幅、升频阈值配置。
  - 支持 PWM 风扇三模式：出厂自动 4 档（40/50/65/80 °C）、自定义 4 档温控曲线（写入 `top-glue-thermal` trip points）、手动 PWM 占空比（配 `sbe-fan-guard` 守护进程：≥85 °C 强制满速 255，≤75 °C 自动恢复）。
  - 解决了开机冲突：`sbe-sysctrl` 使用 `START=99`，同时 `target/linux/feeds/ipq95xx/base-files/etc/init.d/sbe-cpufreq` 检测到 `sbe-sysctrl` 启用时自动让位。
- `package/luci-app-sbe-nss/`：独立的高通 NSS/PPE 硬件加速监控与维护插件（纯 LuCI JS + `rpcd-ucode`），菜单位于 **网络 → 高通 NSS 加速**（`admin/network/sbe_nss`），并在 **状态 → 概览** 挂载卡片（`16_sbe_nss.js`）。
  - 实时展示 ECM 引擎状态、PPE IPv4/IPv6（总/TCP/UDP/非端口/队列）、SFE IPv4/IPv6、Wi-Fi 7 PPE-DS 直通节点、Conntrack 使用率、fw4 flowtable 冲突检测、TCP 拥塞控制（默认 `cubic`，已集成 `kmod-tcp-bbr` 支持界面一键实时切换 CUBIC / BBR 并持久化到 `/etc/sysctl.conf`）、16 MB 缓冲区 / SKB 回收池 / EDMA RPS 核数与 `eth0~eth3` 链路及 `noqueue` 队列状态，提供清空加速表 (`defunct_all`)、重启 ECM、重载 `sysctl` 与按需查看 PPE-DS/异常统计诊断功能。

### 3.6 固件配置精简与优化（`configs/sbe1v1k.config` & `profiles/qsdk.mk`）
- 发行版信息：`OpenWrt 24.10.8`（`CONFIG_VERSIONOPT=y`, `CONFIG_VERSION_FILENAMES=y`）。
- 移除 `luci-app-turboacc`（其 4 个开关均与高通 PPE / Wi-Fi 冲突），改配 `luci-app-upnp` + 中文语言包支持主机游戏 Open NAT。
- 移除与 `CONFIG_KERNEL_SWAP=n` 矛盾的 `zram-swap`，移除 `kmod-ipt-nathelper-rtsp`（省去整套 Perl 编译）、`kmod-qca-nss-ppe-mirror-test`、`kmod-qca-nss-macsec`/`kmod-macsec`/`kmod-qcom-lnx-phy-macsec`、`464xlat`/`6rd`/`map`/`ds-lite`。
- `CONFIG_WPA_MSG_MIN_PRIORITY=3`（替换原 `0`，大幅精简 `wpad` 调试日志与开销）、关闭 `CONFIG_WPA_MQTT_SUPPORT`（移除 `libmosquitto-ssl`）、关闭 `CONFIG_KERNEL_DEBUG_INFO`、`CONFIG_TARGET_PREINIT_TIMEOUT=2`（保留 2 秒 Failsafe 救砖窗口）。
- 保留 `package/sbe1v1k-fixes` 与 `target/linux/feeds/ipq95xx/base-files` 硬件优化：10G LAN 保留 GSO/TSO、2.5G WAN `eth1` 关闭 TSO/GSO 防断流、16 MB TCP 缓冲区、默认 CUBIC 拥塞控制、强制关闭 fw4 flowtable 确保 ECM/PPE 独占硬件加速。**切勿安装 `irqbalance`**（高通 `smp_affinity_settings.sh` 已为 10G 与 PPE-DS 做好四核中断绑定）。

---

## 4. 构建与维护指令

### 4.1 首次一键编译
> 若国内网络拉取 GitHub/源码慢，先设置代理环境变量：
> ```bash
> export http_proxy=http://127.0.0.1:7890 https_proxy=http://127.0.0.1:7890
> ```

```bash
cd /root/SBE1V1K.main
./scripts/sbe1v1k-build.sh -j$(nproc)
```

### 4.2 日常增量修改编译
- 仅修改代码/补丁（未改 `.config` / `profiles/qsdk.mk`）：
  ```bash
  make -j$(nproc) world BUILD_LOG=1
  ```
- 修改了 `configs/sbe1v1k.config` 或 `profiles/qsdk.mk`：
  ```bash
  rm -f tmp/.targetinfo tmp/.config-target.in tmp/info/.targetinfo-*
  make prepare-tmpinfo
  cp configs/sbe1v1k.config .config
  make defconfig
  make -j$(nproc) world BUILD_LOG=1
  ```
- 仅更新外部 feeds（慎用，会重拉上游 `openwrt-24.10` feeds）：
  ```bash
  ./scripts/sbe1v1k-feeds.sh --update
  ```

---

## 5. 给 AI Agent 的关键约束（切勿破坏）

1. **不要开启 fw4 流卸载或全局 BBR**：
   - `99-ppe-offload-owner` 与 `sbe-10g-offload` 明确关闭 `firewall.@defaults[0].flow_offloading` / `turboacc.config.sw_flow` / `hw_flow` / `bbr_cca`。开启 fw4 flowtable 会抢占 ECM/PPE 硬件加速，导致转发降速；开启全局 BBR 会使路由器本机终结的 Wi-Fi TCP 吞吐跌至约 1/3。
   - QSDK 14 NSS/PPE + ECM 原生不支持 `nft-fullcone`，勿强行开启 `CONFIG_PACKAGE_luci-app-turboacc_INCLUDE_NFT_FULLCONE`。
2. **不要在 WAN (`eth1`) 开启 TSO/GSO/SG**：
   - `sbe-10g-offload` 明确对 `eth1` 执行 `ethtool -K eth1 gro on tso off gso off sg off`，防止 2.5G `nss-dp` 口在长时间高负载下发送超长帧导致 TX 队列卡死。
3. **不要把 `include/local-development.mk` 改回递归 `=` 或 `git describe --dirty`**：
   - 会重新引入并行构建目录竞态以及每次 commit 重编 73 个 QCA 包的严重退化。
4. **不要修改 `feeds/` 目录后直接提交**：
   - `feeds/` 是 gitignore 的外部目录，所有对 `feeds/luci` 或 `feeds/packages` 的修改必须以补丁形式放入 `sbe-patches/feeds/<feed>/` 并由 `scripts/sbe1v1k-feeds.sh` 应用。
5. **修改内核 `target/linux/feeds/ipq95xx/config-6.6` 后必须验证无新增 Kconfig 交互项**：
   - OpenWrt 非交互构建运行 `syncconfig`，任何未显式设置的 `(NEW)` 选项都会导致 `target/linux` 失败（如 `CPU_FREQ_GOV_SCHEDUTIL=y` 必须配 `# CONFIG_UCLAMP_TASK is not set`）。
6. **不要让 `sbe-cpufreq` 覆盖 `sbe-sysctrl`**：
   - 保持 `sbe-sysctrl` 为 `START=99`，且 `sbe-cpufreq` 保留对 `sbe-sysctrl` 的让位逻辑。
7. **不要在缺少宿主机工具链（如 `gawk`/`gcc`）的受限容器内运行 `./scripts/feeds update -i -a`**：
   - 缺少 `gawk` 会损坏 `tmp/.packageinfo`。
8. **保持 `sfe_fast_xmit_enable=0` 为默认安全值**：
   - 已在 `qca/src/wlan-open-extns/ath/wifi7/src/wifi7_dp_extn.h` 与 `dp_tx_extn.c` 修复 `ath12k` 在 `fast_xmit` 下丢弃 MLD/Mesh 包及仅刷新 256 B DMA 缓存的两个根因 Bug，同时仍保持默认 `sfe_fast_xmit_enable=0` 并开放 `luci-app-sbe-nss` 开关按需启用。

---

## 6. 提交历史索引（`openwrt-24.10..main`）

| Commit | 摘要 |
| :--- | :--- |
| `0412ba0a13` | OpenWrt 24.10 基线快照（对应上游 `openwrt-24.10 @ c9e5cdbcb0`） |
| `c174f504f8` | 移植 QSDK 14 构建钩子与 `ipq95xx`/SBE1V1K 目标平台 |
| `eabe38bf82` | 移植 QCA NSS 硬件加速、Wi-Fi 7 (`ath12k` PPE-DS) 与 `sbe1v1k-fixes` |
| `908d7e7dae` | 添加 Argon 主题、TurboACC、iStore、`feeds.conf.default` 与构建脚本 |
| `e81dc37aa3` | `sbe1v1k-build.sh` 支持 `-jN` 写法 |
| `27a32b580e` | 修复 `kernel-headers` 通用补丁冲突与 `mosquitto` 2.0.23 哈希 |
| `5a356d11b2` | `ipq95xx` 在 `include/target.mk` 中清空 `GENERIC_*` 补丁/文件目录 |
| `f7e5f3c058` | `perf` 传递 `NO_JEVENTS=1` / `NO_LIBTRACEEVENT=1` 兼容 QSDK 6.6.116 |
| `1d9d79132d` | 补齐 `qca/src/u-boot-2025` 供 `sysupgrade-helper` 编译 |
| `f37e09e6f1` | `sbe1v1k-feeds.sh` 默认跳过重复远程拉取（`--update` 才刷新） |
| `7def3d2a05` | `sbe1v1k-feeds.sh` 打补丁前自动重置 feed 树避免重复应用失败 |
| `62d0226205` | 修复新 glibc 下 Samba4 host 编译 C23 `memset_explicit` 错误 |
| `924970a561` | 升级 `nat46` 至 `2025-11-04` 并导出 QSDK MAP-T staging 头文件 |
| `aaee3a5b94` | `qca-wlan-open` 自动检测 `spatch` 并保护空 `EXT_KERNEL_DIR` |
| `b2edf4a3a9` | 仅编译 `askey_sbe1v1k` 单镜像，新增精简 `Profile/SBE1V1K` 与补丁缓存 |
| `286e9524c4` | 修复 `qca-nss-ppe-l2tp` 头文件、保护 `rstrip.sh` 空签名命令、去掉 `rtsp`/`perl` |
| `b0b37efdb8` | 修复多 radio MLO 下 LuCI Wi-Fi 频率、频宽与功率显示（`iwinfo` + `luci`） |
| `d9ff6b324f` | `iwinfo` `devices.txt` 添加高通 `QCN9224/9274` PCI ID |
| `f94ac61ed8` | 新增 `luci-app-sbe-sysctrl`（IPQ9574 CPU 调频 + PWM 风扇控制） |
| `7a264e2d95` | 固件版本改为正式版 `OpenWrt 24.10.8`（去除 SNAPSHOT） |
| `8ff2121fae` | 修复 `mac80211.sh` 2.4 GHz 40MHz `vht_center_seg0` 与 ACS 信道校验 |
| `8104743e8a` | 修复 `local-development.mk` 递归 `git describe --dirty` 竞态与性能瓶颈 |
| `3beecb63a3` | 修复 `sbe-cpufreq`/`zram-swap` 冲突，启用 `schedutil`，精简 `wpad`/MQTT/测试包 |
| `3a2c37937a` | `config-6.6` 显式关闭 `CONFIG_UCLAMP_TASK` 通过内核非交互 `syncconfig` |
