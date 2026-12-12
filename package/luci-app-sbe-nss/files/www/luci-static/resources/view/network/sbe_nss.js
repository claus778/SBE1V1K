'use strict';
'require view';
'require rpc';
'require poll';
'require dom';
'require ui';

var callNssStatus = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'status'
});

var callNssDetails = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'details'
});

var callNssDefunct = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'defunct'
});

var callNssRestartEcm = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'restart_ecm'
});

var callNssReloadSysctl = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'reload_sysctl'
});

function num(v) {
	return (v != null) ? String(v) : '-';
}

function fmtBytes(b) {
	if (b == null)
		return '-';
	if (b >= 1048576)
		return '%.1f MB (%d)'.format(b / 1048576, b);
	if (b >= 1024)
		return '%.0f KB (%d)'.format(b / 1024, b);
	return '%d B'.format(b);
}

function badge(text, ok) {
	return E('span', {
		'style': 'display:inline-block;padding:2px 8px;border-radius:4px;font-weight:600;color:#fff;background:' +
			(ok ? '#2e7d32' : '#c62828')
	}, text);
}

function warnBadge(text) {
	return E('span', {
		'style': 'display:inline-block;padding:2px 8px;border-radius:4px;font-weight:600;color:#fff;background:#ef6c00'
	}, text);
}

function progressBar(value, max) {
	var vn = parseInt(value, 10) || 0;
	var mn = parseInt(max, 10) || 0;
	var pc = mn > 0 ? Math.min(100, Math.floor((100 / mn) * vn)) : 0;
	return E('div', {
		'class': 'cbi-progressbar',
		'title': '%d / %d (%d%%)'.format(vn, mn, pc)
	}, E('div', { 'style': 'width:%.2f%%'.format(pc) }));
}

function renderSummary(st) {
	var ecm = st.ecm || {};
	var ppe = st.ppe || {};
	var sfe = st.sfe || {};
	var ds = st.ppe_ds || {};
	var ct = st.conntrack || {};
	var skb = st.skb_recycler || {};
	var sc = st.sysctl || {};

	var ppeTotal = (ppe.v4_total || 0) + (ppe.v6_total || 0);
	var sfeTotal = (sfe.v4_total || 0) + (sfe.v6_total || 0);
	var accelTotal = ppeTotal + sfeTotal;

	var ecmNode;
	if (!ecm.loaded) {
		ecmNode = badge('未加载', false);
	} else if (ecm.ipv4_stopped === 1 && ecm.ipv6_stopped === 1) {
		ecmNode = warnBadge('已加载（前端已暂停）');
	} else {
		ecmNode = E('span', {}, [
			badge('运行中', true),
			'  当前硬件/快速转发总连接：%d（PPE %d + SFE %d）｜ ECM DB：%s 连接 / %s 接口 / %s 节点'.format(
				accelTotal, ppeTotal, sfeTotal, num(ecm.conns), num(ecm.ifaces), num(ecm.nodes))
		]);
	}

	var dsNode = ds.enabled
		? E('span', {}, [
			badge('已启用', true),
			ds.nodes != null ? '  活跃直通节点：%d'.format(ds.nodes) : ''
		])
		: warnBadge('未启用');

	var fw4Conflict = !!(sc.fw4_sw_flow || sc.fw4_hw_flow);
	var fw4Node = fw4Conflict
		? E('span', {}, [
			badge('存在冲突', false),
			'  检测到防火墙启用了 fw4 flowtable，会抢占高通 PPE 硬件加速，请关闭防火墙软件/硬件流卸载'
		])
		: E('span', {}, [
			badge('正常（ECM/PPE 独占）', true),
			'  fw4 flowtable 已关闭'
		]);

	var sfeFastNode = (ecm.sfe_fast_xmit == null)
		? '-'
		: (ecm.sfe_fast_xmit === 1
			? E('span', {}, [ badge('已开启', true), '  单路由极速直通模式' ])
			: E('span', {}, [ warnBadge('已关闭'), '  Mesh 兼容模式（由 sbe-mesh-accel 控制）' ]));

	var ccOk = (sc.tcp_cc === 'cubic');
	var ccNode = sc.tcp_cc
		? E('span', {}, [
			ccOk ? badge(sc.tcp_cc, true) : warnBadge(sc.tcp_cc),
			ccOk ? '  推荐（避免全局 BBR 导致 Wi-Fi 终结吞吐下降）' : '  非默认 CUBIC（全局 BBR 可能导致路由器本机 Wi-Fi TCP 降速）'
		])
		: '-';

	var bufOk = (sc.rmem_max >= 16777216 && sc.wmem_max >= 16777216);
	var bufNode = E('span', {}, [
		bufOk ? badge('16 MB 已生效', true) : warnBadge('低于 16 MB'),
		'  rmem_max: %s ｜ wmem_max: %s ｜ backlog: %s'.format(
			fmtBytes(sc.rmem_max), fmtBytes(sc.wmem_max), num(sc.netdev_max_backlog))
	]);

	var skbNode = (skb.max_skbs != null || skb.max_spare_skbs != null)
		? '主池 %s / 备用池 %s'.format(num(skb.max_skbs), num(skb.max_spare_skbs))
		: '-';

	var ctNode = (ct.count != null && ct.max != null)
		? E('div', {}, [
			progressBar(ct.count, ct.max),
			E('div', { 'style': 'margin-top:4px;font-size:12px;opacity:.85' },
				'%d / %d（%.1f%%）'.format(ct.count, ct.max, ct.max > 0 ? (ct.count * 100 / ct.max) : 0))
		])
		: '-';

	var rows = [
		[ 'ECM 加速引擎状态', ecmNode ],
		[ 'Wi-Fi 7 PPE-DS 直通', dsNode ],
		[ '连接跟踪数 (Conntrack)', ctNode ],
		[ '转发加速归属检查', fw4Node ],
		[ 'SFE Fast Xmit', sfeFastNode ],
		[ 'TCP 拥塞控制', ccNode ],
		[ '10G Socket 缓冲区', bufNode ],
		[ 'SKB 内存回收池', skbNode ]
	];

	return E('table', { 'class': 'table' }, rows.map(function(r) {
		return E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td left', 'width': '28%' }, [ E('strong', r[0]) ]),
			E('td', { 'class': 'td left' }, [ r[1] ])
		]);
	}));
}

function renderCounters(st) {
	var ppe = st.ppe || {};
	var sfe = st.sfe || {};

	var head = E('tr', { 'class': 'tr table-titles' }, [
		E('th', { 'class': 'th' }, '加速路径'),
		E('th', { 'class': 'th' }, '总加速连接'),
		E('th', { 'class': 'th' }, 'TCP'),
		E('th', { 'class': 'th' }, 'UDP'),
		E('th', { 'class': 'th' }, '非端口协议'),
		E('th', { 'class': 'th' }, '待加速 / 待减速')
	]);

	var dataRows = [
		[
			'PPE 硬件加速 (IPv4)',
			num(ppe.v4_total), num(ppe.v4_tcp), num(ppe.v4_udp),
			num(ppe.v4_non_ported),
			'%s / %s'.format(num(ppe.v4_pending_accel), num(ppe.v4_pending_decel))
		],
		[
			'PPE 硬件加速 (IPv6)',
			num(ppe.v6_total), num(ppe.v6_tcp), num(ppe.v6_udp),
			num(ppe.v6_non_ported),
			'%s / %s'.format(num(ppe.v6_pending_accel), num(ppe.v6_pending_decel))
		],
		[
			'SFE 快速转发 (IPv4)',
			num(sfe.v4_total), num(sfe.v4_tcp), num(sfe.v4_udp), '-', '-'
		],
		[
			'SFE 快速转发 (IPv6)',
			num(sfe.v6_total), num(sfe.v6_tcp), num(sfe.v6_udp), '-', '-'
		]
	];

	return E('table', { 'class': 'table cbi-section-table' }, [ head ].concat(dataRows.map(function(r) {
		return E('tr', { 'class': 'tr cbi-section-table-row' }, r.map(function(cell, idx) {
			return E('td', { 'class': 'td left' }, idx === 0 ? E('strong', cell) : cell);
		}));
	})));
}

function renderPorts(st) {
	var ports = Array.isArray(st.ports) ? st.ports : [];
	var head = E('tr', { 'class': 'tr table-titles' }, [
		E('th', { 'class': 'th' }, '接口'),
		E('th', { 'class': 'th' }, '端口角色'),
		E('th', { 'class': 'th' }, '链路状态'),
		E('th', { 'class': 'th' }, '协商速率'),
		E('th', { 'class': 'th' }, 'MTU'),
		E('th', { 'class': 'th' }, '队列规则 (qdisc)')
	]);

	if (!ports.length) {
		return E('div', { 'class': 'cbi-value-description' }, '未检测到 eth0~eth3 接口。');
	}

	return E('table', { 'class': 'table cbi-section-table' }, [ head ].concat(ports.map(function(p) {
		var up = (p.operstate === 'up');
		var speedStr = p.speed ? (p.speed >= 1000 ? '%.1f Gbps (%d Mb/s)'.format(p.speed / 1000, p.speed) : '%d Mb/s'.format(p.speed)) : '-';
		var qdiscNode = !p.qdisc ? '-' : (p.qdisc === 'noqueue'
			? badge('noqueue', true)
			: warnBadge(p.qdisc + '（建议 noqueue）'));

		return E('tr', { 'class': 'tr cbi-section-table-row' }, [
			E('td', { 'class': 'td left' }, E('strong', p.name)),
			E('td', { 'class': 'td left' }, p.label),
			E('td', { 'class': 'td left' }, up ? badge('UP', true) : E('span', { 'style': 'opacity:.65' }, p.operstate || 'down')),
			E('td', { 'class': 'td left' }, speedStr),
			E('td', { 'class': 'td left' }, num(p.mtu)),
			E('td', { 'class': 'td left' }, qdiscNode)
		]);
	})));
}

return view.extend({
	handleSave: null,
	handleSaveApply: null,
	handleReset: null,

	load: function() {
		return L.resolveDefault(callNssStatus(), {});
	},

	render: function(st) {
		var summaryBox = E('div', {}, renderSummary(st || {}));
		var counterBox = E('div', {}, renderCounters(st || {}));
		var portsBox = E('div', {}, renderPorts(st || {}));
		var detailBox = E('div', { 'style': 'display:none;margin-top:12px' });

		function refreshNow() {
			return L.resolveDefault(callNssStatus(), {}).then(function(res) {
				var d = res || {};
				dom.content(summaryBox, renderSummary(d));
				dom.content(counterBox, renderCounters(d));
				dom.content(portsBox, renderPorts(d));
			});
		}

		poll.add(refreshNow, 3);

		var btnRefresh = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'click': ui.createHandlerFn(this, function() {
				return refreshNow();
			})
		}, '立即刷新');

		var btnDefunct = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'style': 'margin-left:8px',
			'click': ui.createHandlerFn(this, function() {
				return callNssDefunct().then(function(res) {
					if (res && res.ok)
						ui.addNotification(null, E('p', '已清空 ECM 硬件加速连接表，新流量将自动重新建立加速。'), 'info');
					else
						ui.addNotification(null, E('p', '清空失败：' + ((res && res.error) || '未知错误')), 'warning');
					return refreshNow();
				});
			})
		}, '清空加速表 (defunct)');

		var btnRestartEcm = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'style': 'margin-left:8px',
			'click': ui.createHandlerFn(this, function() {
				return callNssRestartEcm().then(function(res) {
					if (res && res.ok)
						ui.addNotification(null, E('p', '高通 ECM / PPE 加速服务已重启。'), 'info');
					else
						ui.addNotification(null, E('p', '重启 ECM 失败：' + ((res && res.error) || ('exit ' + (res ? res.code : '?')))), 'warning');
					return refreshNow();
				});
			})
		}, '重启 ECM 服务');

		var btnSysctl = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'style': 'margin-left:8px',
			'click': ui.createHandlerFn(this, function() {
				return callNssReloadSysctl().then(function(res) {
					if (res && res.ok)
						ui.addNotification(null, E('p', '内核网络调优 (sysctl) 已重载。'), 'info');
					else
						ui.addNotification(null, E('p', '重载 sysctl 失败。'), 'warning');
					return refreshNow();
				});
			})
		}, '重载网络调优 (sysctl)');

		var btnDetails = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'style': 'margin-left:8px',
			'click': ui.createHandlerFn(this, function() {
				if (detailBox.style.display !== 'none') {
					detailBox.style.display = 'none';
					return;
				}
				return L.resolveDefault(callNssDetails(), {}).then(function(d) {
					d = d || {};
					detailBox.style.display = 'block';
					dom.content(detailBox, [
						E('h4', {}, 'Wi-Fi 7 PPE-DS 直通节点信息 (ppe_ds_node_info)'),
						E('pre', { 'style': 'max-height:260px;overflow:auto;padding:10px;border:1px solid #ccc;border-radius:4px;font-size:12px' },
							d.ppe_ds_node_info || '（暂无数据或未启用 PPE-DS）'),
						E('h4', { 'style': 'margin-top:12px' }, 'PPE IPv4 异常统计 (ecm_ppe_v4_exception_stats)'),
						E('pre', { 'style': 'max-height:260px;overflow:auto;padding:10px;border:1px solid #ccc;border-radius:4px;font-size:12px' },
							d.ppe_v4_exceptions || '（暂无数据）'),
						E('h4', { 'style': 'margin-top:12px' }, 'PPE IPv6 异常统计 (ecm_ppe_v6_exception_stats)'),
						E('pre', { 'style': 'max-height:260px;overflow:auto;padding:10px;border:1px solid #ccc;border-radius:4px;font-size:12px' },
							d.ppe_v6_exceptions || '（暂无数据）')
					]);
				});
			})
		}, '展开 / 收起详细诊断');

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', { 'name': 'content' }, '高通 NSS / PPE 硬件加速监控'),
			E('div', { 'class': 'cbi-map-descr' },
				'实时监控 IPQ9574 (SBE1V1K) 的 QSDK 14 PPE 硬件转发、SFE 快速路径、Wi-Fi 7 PPE-DS 直通与网络栈调优状态（每 3 秒自动刷新）。'),
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'class': 'cbi-section-node', 'style': 'padding:10px 12px' }, [
					btnRefresh, btnDefunct, btnRestartEcm, btnSysctl, btnDetails
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '加速引擎与健康状态'),
				summaryBox
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, 'PPE / SFE 实时加速连接统计'),
				counterBox
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '有线网口 (nss-dp) 队列与链路状态'),
				portsBox
			]),
			detailBox
		]);
	}
});
