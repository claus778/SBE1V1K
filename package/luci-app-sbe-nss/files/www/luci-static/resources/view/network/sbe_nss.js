'use strict';
'require view';
'require rpc';
'require poll';
'require dom';
'require ui';

var callNssStatus = rpc.declare({ object: 'luci.sbe_nss', method: 'status' });
var callNssDetails = rpc.declare({ object: 'luci.sbe_nss', method: 'details' });
var callNssDefunct = rpc.declare({ object: 'luci.sbe_nss', method: 'defunct' });
var callNssRestartEcm = rpc.declare({ object: 'luci.sbe_nss', method: 'restart_ecm' });
var callNssReloadSysctl = rpc.declare({ object: 'luci.sbe_nss', method: 'reload_sysctl' });
var callNssDropCaches = rpc.declare({ object: 'luci.sbe_nss', method: 'drop_caches' });
var callNssSetTcpCc = rpc.declare({ object: 'luci.sbe_nss', method: 'set_tcp_cc', params: [ 'algo' ] });
var callNssSetAccel = rpc.declare({ object: 'luci.sbe_nss', method: 'set_accel', params: [ 'proto', 'enabled' ] });
var callNssSetSfeFast = rpc.declare({ object: 'luci.sbe_nss', method: 'set_sfe_fast_xmit', params: [ 'enabled' ] });
var callNssSetTfo = rpc.declare({ object: 'luci.sbe_nss', method: 'set_tfo', params: [ 'enabled' ] });
var callNssSetSkb = rpc.declare({ object: 'luci.sbe_nss', method: 'set_skb_profile', params: [ 'profile' ] });

var STYLE_TEXT = [
	'#sbe-nss-root { max-width: 100%; overflow-x: hidden; }',
	'#sbe-nss-root .sbe-actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 12px; }',
	'#sbe-nss-root .sbe-actions .btn { margin: 0 !important; }',
	'#sbe-nss-root .sbe-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }',
	'#sbe-nss-root .sbe-kpi { padding: 12px; border-radius: 8px; border: 1px solid rgba(127,127,127,.22); background: rgba(127,127,127,.06); min-width: 0; }',
	'#sbe-nss-root .sbe-kpi-label { font-size: 12px; opacity: .75; margin-bottom: 4px; }',
	'#sbe-nss-root .sbe-kpi-val { font-size: 20px; font-weight: 700; line-height: 1.25; word-break: break-all; }',
	'#sbe-nss-root .sbe-kpi-sub { font-size: 12px; opacity: .78; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
	'#sbe-nss-root .sbe-badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; color: #fff; line-height: 1.4; vertical-align: middle; }',
	'#sbe-nss-root .sbe-ok { background: #2e7d32; }',
	'#sbe-nss-root .sbe-warn { background: #ef6c00; }',
	'#sbe-nss-root .sbe-err { background: #c62828; }',
	'#sbe-nss-root .sbe-ctrl-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }',
	'#sbe-nss-root .sbe-ctrl-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(127,127,127,.22); background: rgba(127,127,127,.04); min-width: 0; }',
	'#sbe-nss-root .sbe-ctrl-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }',
	'#sbe-nss-root .sbe-ctrl-title { font-size: 13px; font-weight: 600; }',
	'#sbe-nss-root .sbe-ctrl-sub { font-size: 11px; opacity: .7; }',
	'#sbe-nss-root .sbe-seg { display: inline-flex; flex-wrap: nowrap; gap: 4px; flex-shrink: 0; }',
	'#sbe-nss-root .sbe-seg .btn { margin: 0 !important; padding: 3px 10px; min-height: 30px; line-height: 1.3; font-size: 12px; }',
	'#sbe-nss-root .sbe-kv-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }',
	'#sbe-nss-root .sbe-kv-item { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: 8px; border: 1px solid rgba(127,127,127,.2); background: rgba(127,127,127,.04); min-width: 0; }',
	'#sbe-nss-root .sbe-kv-k { font-size: 12px; opacity: .72; font-weight: 600; }',
	'#sbe-nss-root .sbe-kv-v { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; font-size: 13px; word-break: break-word; }',
	'#sbe-nss-root .sbe-table-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }',
	'#sbe-nss-root .sbe-pre { max-height: 260px; overflow: auto; padding: 10px; border: 1px solid rgba(127,127,127,.28); border-radius: 6px; font-size: 12px; white-space: pre-wrap; word-break: break-all; }',
	'@media (max-width: 768px) {',
	'  #sbe-nss-root .sbe-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }',
	'  #sbe-nss-root .sbe-kpi { padding: 10px; }',
	'  #sbe-nss-root .sbe-kpi-val { font-size: 18px; }',
	'  #sbe-nss-root .sbe-ctrl-grid { grid-template-columns: 1fr; gap: 8px; }',
	'  #sbe-nss-root .sbe-ctrl-item { flex-direction: column; align-items: stretch; gap: 8px; }',
	'  #sbe-nss-root .sbe-seg { width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); }',
	'  #sbe-nss-root .sbe-seg .btn { width: 100%; min-height: 34px; text-align: center; }',
	'  #sbe-nss-root .sbe-kv-list { grid-template-columns: 1fr; gap: 8px; }',
	'  #sbe-nss-root .sbe-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 8px; }',
	'  #sbe-nss-root .sbe-actions .btn { width: 100%; min-height: 36px; text-align: center; }',
	'  #sbe-nss-root .sbe-actions .btn:last-child:nth-child(odd) { grid-column: 1 / -1; }',
	'  #sbe-nss-root .sbe-rtable .table-titles { display: none; }',
	'  #sbe-nss-root .sbe-rtable, #sbe-nss-root .sbe-rtable tbody { display: block; width: 100%; }',
	'  #sbe-nss-root .sbe-rtable .tr.cbi-section-table-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 10px; padding: 10px 12px; margin-bottom: 8px; border: 1px solid rgba(127,127,127,.22); border-radius: 8px; background: rgba(127,127,127,.04); }',
	'  #sbe-nss-root .sbe-rtable .tr.cbi-section-table-row .td { display: flex; flex-direction: column; padding: 0 !important; border: 0 !important; text-align: left !important; min-width: 0; }',
	'  #sbe-nss-root .sbe-rtable .tr.cbi-section-table-row .td:first-child { grid-column: 1 / -1; padding-bottom: 4px !important; border-bottom: 1px solid rgba(127,127,127,.15) !important; }',
	'  #sbe-nss-root .sbe-rtable .tr.cbi-section-table-row .td[data-label]::before { content: attr(data-label); font-size: 11px; opacity: .68; margin-bottom: 2px; }',
	'  #sbe-nss-root .sbe-rtable .tr.cbi-section-table-row .td:first-child::before { display: none; }',
	'}'
].join('\n');

function num(v) {
	return (v != null) ? String(v) : '-';
}

function fmtSize(b) {
	if (b == null) return '-';
	if (b >= 1048576) return '%.0fM'.format(b / 1048576);
	if (b >= 1024) return '%.0fK'.format(b / 1024);
	return '%dB'.format(b);
}

function fmtMb(kb) {
	return (kb != null) ? '%.0fM'.format(kb / 1024) : '-';
}

function badge(text, cls) {
	return E('span', { 'class': 'sbe-badge ' + cls }, text);
}

function progressBar(value, max) {
	var vn = parseInt(value, 10) || 0;
	var mn = parseInt(max, 10) || 0;
	var pc = mn > 0 ? Math.min(100, Math.floor((100 / mn) * vn)) : 0;
	return E('div', {
		'class': 'cbi-progressbar',
		'style': 'margin-top:6px;height:8px',
		'title': '%d / %d (%d%%)'.format(vn, mn, pc)
	}, E('div', { 'style': 'width:%.2f%%'.format(pc) }));
}

function segBtn(label, active, disabled, handler) {
	return E('button', {
		'class': 'btn cbi-button ' + (active ? 'cbi-button-apply' : 'cbi-button-neutral'),
		'disabled': (active || disabled) ? 'disabled' : null,
		'click': ui.createHandlerFn(null, handler)
	}, label);
}

function renderKpis(st) {
	var ppe = st.ppe || {};
	var sfe = st.sfe || {};
	var ct = st.conntrack || {};
	var mem = st.memory || {};
	var sfeTotal = sfe.v4_total == null && sfe.v6_total == null ? null : (sfe.v4_total || 0) + (sfe.v6_total || 0);
	var memPct = (mem.total_kb > 0) ? (mem.used_kb * 100 / mem.total_kb) : 0;

	return E('div', { 'class': 'sbe-kpi-grid' }, [
		E('div', { 'class': 'sbe-kpi' }, [
			E('div', { 'class': 'sbe-kpi-label' }, 'PPE IPv4'),
			E('div', { 'class': 'sbe-kpi-val' }, num(ppe.v4_total)),
			E('div', { 'class': 'sbe-kpi-sub' }, 'TCP %s · UDP %s'.format(num(ppe.v4_tcp), num(ppe.v4_udp)))
		]),
		E('div', { 'class': 'sbe-kpi' }, [
			E('div', { 'class': 'sbe-kpi-label' }, 'PPE IPv6'),
			E('div', { 'class': 'sbe-kpi-val' }, num(ppe.v6_total)),
			E('div', { 'class': 'sbe-kpi-sub' }, 'TCP %s · UDP %s'.format(num(ppe.v6_tcp), num(ppe.v6_udp)))
		]),
		E('div', { 'class': 'sbe-kpi' }, [
			E('div', { 'class': 'sbe-kpi-label' }, 'SFE / Conntrack'),
			E('div', { 'class': 'sbe-kpi-val' }, '%s / %s'.format(num(sfeTotal), num(ct.count))),
			E('div', { 'class': 'sbe-kpi-sub' }, '上限 %s'.format(num(ct.max)))
		]),
		E('div', { 'class': 'sbe-kpi' }, [
			E('div', { 'class': 'sbe-kpi-label' }, '内存使用'),
			E('div', { 'class': 'sbe-kpi-val' }, mem.total_kb ? '%s / %s'.format(fmtMb(mem.used_kb), fmtMb(mem.total_kb)) : '-'),
			mem.total_kb
				? E('div', {}, [
					progressBar(mem.used_kb, mem.total_kb),
					E('div', { 'class': 'sbe-kpi-sub' }, '%.0f%% · 缓存 %s'.format(memPct, fmtMb(mem.cached_kb)))
				])
				: E('div', { 'class': 'sbe-kpi-sub' }, '-')
		])
	]);
}

function renderControls(st, handlers) {
	var ecm = st.ecm || {};
	var sc = st.sysctl || {};
	var skb = st.skb_recycler || {};
	var v4On = (ecm.loaded && ecm.ipv4_stopped !== 1);
	var v6On = (ecm.loaded && ecm.ipv6_stopped !== 1);
	var fastOn = (ecm.sfe_fast_xmit === 1);
	var tfoOn = (sc.tcp_fastopen > 0);
	var availCc = Array.isArray(sc.available_tcp_cc) ? sc.available_tcp_cc : [];
	var hasBbr = (availCc.indexOf('bbr') >= 0);

	var rows = [
		{
			title: 'PPE / ECM IPv4 加速',
			sub: v4On ? '硬件加速运行中' : '已暂停',
			ctrl: E('span', { 'class': 'sbe-seg' }, [
				segBtn('开启', v4On, !ecm.loaded, function() { return handlers.setAccel('ipv4', 1); }),
				segBtn('暂停', !v4On, !ecm.loaded, function() { return handlers.setAccel('ipv4', 0); })
			])
		},
		{
			title: 'PPE / ECM IPv6 加速',
			sub: v6On ? '硬件加速运行中' : '已暂停',
			ctrl: E('span', { 'class': 'sbe-seg' }, [
				segBtn('开启', v6On, !ecm.loaded, function() { return handlers.setAccel('ipv6', 1); }),
				segBtn('暂停', !v6On, !ecm.loaded, function() { return handlers.setAccel('ipv6', 0); })
			])
		},
		{
			title: 'SFE Fast Xmit 快速直通',
			sub: fastOn ? '已开启（已含 Wi-Fi 7 内核修复）' : '已关闭（保守模式）',
			ctrl: E('span', { 'class': 'sbe-seg' }, [
				segBtn('开启', fastOn, ecm.sfe_fast_xmit == null, function() { return handlers.setSfeFast(1); }),
				segBtn('关闭', !fastOn, ecm.sfe_fast_xmit == null, function() { return handlers.setSfeFast(0); })
			])
		},
		{
			title: 'TCP 拥塞控制',
			sub: sc.tcp_cc ? ('当前 ' + sc.tcp_cc) : '-',
			ctrl: E('span', { 'class': 'sbe-seg' }, [
				segBtn('CUBIC', sc.tcp_cc === 'cubic', false, function() { return handlers.setTcpCc('cubic'); }),
				segBtn(hasBbr ? 'BBR' : 'BBR 未加载', sc.tcp_cc === 'bbr', !hasBbr, function() { return handlers.setTcpCc('bbr'); })
			])
		},
		{
			title: 'TCP Fast Open (TFO)',
			sub: tfoOn ? '已启用 (3)' : '已关闭 (0)',
			ctrl: E('span', { 'class': 'sbe-seg' }, [
				segBtn('开启', tfoOn, false, function() { return handlers.setTfo(1); }),
				segBtn('关闭', !tfoOn, false, function() { return handlers.setTfo(0); })
			])
		},
		{
			title: 'SKB 内存回收池',
			sub: skb.max_skbs != null ? '%s / %s'.format(num(skb.max_skbs), num(skb.max_spare_skbs)) : '-',
			ctrl: E('span', { 'class': 'sbe-seg' }, [
				segBtn('省内存', skb.profile === 'low', skb.max_skbs == null, function() { return handlers.setSkb('low'); }),
				segBtn('均衡', skb.profile === 'balanced', skb.max_skbs == null, function() { return handlers.setSkb('balanced'); }),
				segBtn('极限', skb.profile === 'max', skb.max_skbs == null, function() { return handlers.setSkb('max'); })
			])
		}
	];

	return E('div', { 'class': 'sbe-ctrl-grid' }, rows.map(function(r) {
		return E('div', { 'class': 'sbe-ctrl-item' }, [
			E('div', { 'class': 'sbe-ctrl-meta' }, [
				E('div', { 'class': 'sbe-ctrl-title' }, r.title),
				E('div', { 'class': 'sbe-ctrl-sub' }, r.sub)
			]),
			r.ctrl
		]);
	}));
}

function renderSummary(st) {
	var ecm = st.ecm || {};
	var ds = st.ppe_ds || {};
	var drv = st.ppe_drv || {};
	var sc = st.sysctl || {};
	var mem = st.memory || {};
	var ports = Array.isArray(st.ports) ? st.ports : [];

	var v4Req = drv.v4_create_req;
	var v4FailConn = drv.v4_create_fail_conn;
	var v4FailDs = drv.v4_create_fail_invalid_ds_node;
	var failParts = [];
	var failMap = [
		[ 'DS 无效', v4FailDs ],
		[ 'rx_if', drv.v4_create_fail_invalid_rx_if ],
		[ 'tx_if', drv.v4_create_fail_invalid_tx_if ],
		[ 'rx_port', drv.v4_create_fail_invalid_rx_port ],
		[ 'tx_port', drv.v4_create_fail_invalid_tx_port ],
		[ 'bridge', drv.v4_create_fail_bridge_noexist ],
		[ 'vlan', drv.v4_create_fail_vlan_filter ],
		[ 'br_nat', drv.v4_create_fail_bridge_nat ],
		[ 'snat+dnat', drv.v4_create_fail_snat_dnat ],
		[ 'pcp', drv.v4_create_fail_inner_vlan_pcp ]
	];
	var knownFail = 0;
	var complete = true;
	failMap.forEach(function(pair) {
		if (pair[1] == null)
			complete = false;
		else if (pair[1] > 0) {
			knownFail += Number(pair[1]);
			failParts.push(pair[0] + ' ' + num(pair[1]));
		}
	});
	// Older rpcd versions may omit some reasons. Don't classify missing counters as other.
	if (complete && v4FailConn > knownFail)
		failParts.push('其他 ' + num(v4FailConn - knownFail));
	var failDetail = failParts.length ? failParts.join(' · ') : (v4FailConn === 0 ? '无连接填充失败' : '原因明细不可用');
	var v4FailRate = v4Req > 0 && v4FailConn != null ? (v4FailConn * 100 / v4Req) : 0;
	var highFail = (v4Req >= 20 && v4FailRate >= 30);
	var missingWifiPlugin = !!(ecm.loaded && ecm.wifi_plugin_loaded === false);

	var badQdiscs = ports.filter(function(p) {
		return p.qdisc && p.qdisc !== 'noqueue';
	});

	var ecmVal = !ecm.loaded
		? [ badge('未加载', 'sbe-err') ]
		: (ecm.ipv4_stopped === 1 && ecm.ipv6_stopped === 1)
			? [ badge('已暂停', 'sbe-warn') ]
			: highFail
				? [ badge('IPv4 连接填充失败 %.0f%%'.format(v4FailRate), 'sbe-warn') ]
				: [ badge('运行中', 'sbe-ok'), E('span', {}, 'DB %s · 接口 %s · 节点 %s'.format(num(ecm.conns), num(ecm.ifaces), num(ecm.nodes))) ];

	var dsVal = !ds.enabled
		? [ badge('未启用', 'sbe-warn') ]
		: (ds.nodes === 0)
			? [ badge('已启用 (0 节点)', 'sbe-warn') ]
			: [ badge('已启用', 'sbe-ok'), E('span', {}, ds.nodes != null ? '%d 节点'.format(ds.nodes) : '') ];
	if (missingWifiPlugin)
		dsVal.push(badge('缺少 qca_wifi_nss_plugins', 'sbe-err'));

	var fw4Conflict = !!(sc.fw4_sw_flow || sc.fw4_hw_flow);
	var fw4Val = fw4Conflict
		? [ badge('fw4 冲突', 'sbe-err'), E('span', {}, '请关闭防火墙流卸载') ]
		: [ badge('PPE 独占', 'sbe-ok') ];

	var qdiscVal;
	if (st.tc_present === false) {
		qdiscVal = [ badge('缺少 tc 工具', 'sbe-err'), E('span', {}, '无法设置 noqueue，PPE 会退化/拒接') ];
	} else if (badQdiscs.length > 0) {
		qdiscVal = [
			badge('非 noqueue 队列', 'sbe-warn'),
			E('span', {}, badQdiscs.map(function(p) { return p.name + ':' + p.qdisc; }).join(' · '))
		];
	} else if (!ports.length || ports.some(function(p) { return !p.qdisc; })) {
		qdiscVal = [ badge('队列信息不完整', 'sbe-warn') ];
	} else {
		qdiscVal = [ badge('noqueue 正常', 'sbe-ok') ];
	}

	var v4Val = [ E('span', {}, 'L3 %s · DS %s · RFS %s · 连接填充失败/请求 %s/%s'.format(
		num(drv.v4_l3_flows), num(drv.v4_ds_flows), num(drv.v4_create_rfs_req), num(v4FailConn), num(v4Req))),
		E('span', {}, failDetail) ];
	var v6Val = [ E('span', {}, 'L3 %s · DS %s · 连接填充失败/请求 %s/%s · DS 无效 %s'.format(
		num(drv.v6_l3_flows), num(drv.v6_ds_flows), num(drv.v6_create_fail_conn), num(drv.v6_create_req), num(drv.v6_create_fail_invalid_ds_node))) ];

	var bufOk = (sc.rmem_max >= 16777216 && sc.wmem_max >= 16777216);
	var bufVal = [
		badge(bufOk ? '16M' : fmtSize(sc.rmem_max), bufOk ? 'sbe-ok' : 'sbe-warn'),
		E('span', {}, '默认 %s · backlog %s%s'.format(
			fmtSize(sc.rmem_default), num(sc.netdev_max_backlog),
			sc.edma_rps_cores != null ? ' · RPS %d 核'.format(sc.edma_rps_cores) : ''))
	];

	var memVal = [
		E('span', {}, '可用 %s · 缓存 %s · Slab %s'.format(fmtMb(mem.avail_kb), fmtMb(mem.cached_kb), fmtMb(mem.slab_kb)))
	];

	var items = [
		[ 'ECM 引擎', ecmVal ],
		[ 'Wi-Fi 7 PPE-DS', dsVal ],
		[ '加速归属', fw4Val ],
		[ '网口队列', qdiscVal ],
		[ 'PPE IPv4 建流', v4Val ],
		[ 'PPE IPv6 建流', v6Val ],
		[ 'Socket 缓冲 / RPS', bufVal ],
		[ '系统内存详情', memVal ]
	];

	return E('div', { 'class': 'sbe-kv-list' }, items.map(function(it) {
		return E('div', { 'class': 'sbe-kv-item' }, [
			E('div', { 'class': 'sbe-kv-k' }, it[0]),
			E('div', { 'class': 'sbe-kv-v' }, it[1])
		]);
	}));
}

function renderCounters(st) {
	var ppe = st.ppe || {};
	var sfe = st.sfe || {};
	var labels = [ '路径', '总数', 'TCP', 'UDP', '非端口', '队列' ];

	var head = E('tr', { 'class': 'tr table-titles' }, labels.map(function(t) {
		return E('th', { 'class': 'th' }, t);
	}));

	var rows = [
		[ 'PPE IPv4', num(ppe.v4_total), num(ppe.v4_tcp), num(ppe.v4_udp), num(ppe.v4_non_ported), '%s / %s'.format(num(ppe.v4_pending_accel), num(ppe.v4_pending_decel)) ],
		[ 'PPE IPv6', num(ppe.v6_total), num(ppe.v6_tcp), num(ppe.v6_udp), num(ppe.v6_non_ported), '%s / %s'.format(num(ppe.v6_pending_accel), num(ppe.v6_pending_decel)) ],
		[ 'SFE IPv4', num(sfe.v4_total), num(sfe.v4_tcp), num(sfe.v4_udp), '-', '-' ],
		[ 'SFE IPv6', num(sfe.v6_total), num(sfe.v6_tcp), num(sfe.v6_udp), '-', '-' ]
	];

	return E('div', { 'class': 'sbe-table-wrap' }, [
		E('table', { 'class': 'table cbi-section-table sbe-rtable' }, [ head ].concat(rows.map(function(r) {
			return E('tr', { 'class': 'tr cbi-section-table-row' }, r.map(function(cell, idx) {
				return E('td', { 'class': 'td left', 'data-label': labels[idx] }, idx === 0 ? E('strong', cell) : cell);
			}));
		})))
	]);
}

function renderPorts(st) {
	var ports = Array.isArray(st.ports) ? st.ports : [];
	if (!ports.length)
		return E('div', { 'class': 'cbi-value-description' }, '无可用网口');

	var labels = [ '接口', '角色', '状态', '速率', 'MTU', 'qdisc' ];
	var head = E('tr', { 'class': 'tr table-titles' }, labels.map(function(t) {
		return E('th', { 'class': 'th' }, t);
	}));

	return E('div', { 'class': 'sbe-table-wrap' }, [
		E('table', { 'class': 'table cbi-section-table sbe-rtable' }, [ head ].concat(ports.map(function(p) {
			var up = (p.operstate === 'up' || (p.operstate === 'unknown' && p.label === 'PPPoE'));
			var speedStr = p.speed ? (p.speed >= 1000 ? '%.1fG'.format(p.speed / 1000) : '%dM'.format(p.speed)) : '-';
			var qdiscNode = !p.qdisc
				? (st.tc_present === false ? badge('缺 tc', 'sbe-err') : '-')
				: badge(p.qdisc, p.qdisc === 'noqueue' ? 'sbe-ok' : 'sbe-warn');
			var cells = [
				E('strong', p.name + ' (' + p.label + ')'),
				p.label,
				up ? badge('UP', 'sbe-ok') : E('span', { 'style': 'opacity:.65' }, p.operstate || 'down'),
				speedStr,
				num(p.mtu),
				qdiscNode
			];
			return E('tr', { 'class': 'tr cbi-section-table-row' }, cells.map(function(c, idx) {
				return E('td', { 'class': 'td left', 'data-label': labels[idx] }, c);
			}));
		})))
	]);
}

return view.extend({
	handleSave: null,
	handleSaveApply: null,
	handleReset: null,

	load: function() {
		return L.resolveDefault(callNssStatus(), {});
	},

	render: function(st) {
		var kpiBox = E('div', {});
		var ctrlBox = E('div', {});
		var summaryBox = E('div', {});
		var counterBox = E('div', {});
		var portsBox = E('div', {});
		var detailBox = E('div', { 'style': 'display:none;margin-top:12px' });

		function notify(ok, okMsg, errMsg) {
			ui.addNotification(null, E('p', ok ? okMsg : errMsg), ok ? 'info' : 'warning');
		}

		var handlers = {
			setAccel: function(proto, en) {
				return callNssSetAccel(proto, en).then(function(res) {
					notify(res && res.ok, proto.toUpperCase() + ' 加速已' + (en ? '开启' : '暂停'), '操作失败：' + ((res && res.error) || '未知错误'));
					return refreshNow();
				});
			},
			setSfeFast: function(en) {
				return callNssSetSfeFast(en).then(function(res) {
					notify(res && res.ok, 'SFE Fast Xmit 已' + (en ? '开启' : '关闭'), '操作失败：' + ((res && res.error) || '未知错误'));
					return refreshNow();
				});
			},
			setTcpCc: function(algo) {
				return callNssSetTcpCc(algo).then(function(res) {
					notify(res && res.ok, 'TCP 算法已切换为 ' + ((res && res.tcp_cc) || algo), '切换失败：' + ((res && res.error) || '未知错误'));
					return refreshNow();
				});
			},
			setTfo: function(en) {
				return callNssSetTfo(en).then(function(res) {
					notify(res && res.ok, 'TCP Fast Open 已' + (en ? '开启' : '关闭'), '操作失败：' + ((res && res.error) || '未知错误'));
					return refreshNow();
				});
			},
			setSkb: function(prof) {
				return callNssSetSkb(prof).then(function(res) {
					notify(res && res.ok, 'SKB 回收池已切换为 ' + (res ? (res.max_skbs + ' / ' + res.max_spare_skbs) : prof), '操作失败：' + ((res && res.error) || '未知错误'));
					return refreshNow();
				});
			}
		};

		function applyData(d) {
			d = d || {};
			dom.content(kpiBox, renderKpis(d));
			dom.content(ctrlBox, renderControls(d, handlers));
			dom.content(summaryBox, renderSummary(d));
			dom.content(counterBox, renderCounters(d));
			dom.content(portsBox, renderPorts(d));
		}

		function refreshNow() {
			return L.resolveDefault(callNssStatus(), {}).then(applyData);
		}

		applyData(st);
		poll.add(refreshNow, 3);

		var btnRefresh = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'click': ui.createHandlerFn(this, refreshNow)
		}, '刷新');

		var btnDefunct = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'click': ui.createHandlerFn(this, function() {
				return callNssDefunct().then(function(res) {
					notify(res && res.ok, '加速表已清空', '清空失败：' + ((res && res.error) || '未知错误'));
					return refreshNow();
				});
			})
		}, '清空加速表');

		var btnRestartEcm = E('button', {
			'class': 'btn cbi-button cbi-button-apply',
			'click': ui.createHandlerFn(this, function() {
				return callNssRestartEcm().then(function(res) {
					notify(res && res.ok, 'ECM 服务已重启', '重启 ECM 失败');
					return refreshNow();
				});
			})
		}, '重启 ECM');

		var btnDropMem = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'click': ui.createHandlerFn(this, function() {
				return callNssDropCaches().then(function(res) {
					var freed = (res && res.after_avail_kb > res.before_avail_kb) ? ((res.after_avail_kb - res.before_avail_kb) / 1024) : 0;
					notify(res && res.ok, '缓存已释放（新增可用 %.0f MB）'.format(freed), '释放缓存失败');
					return refreshNow();
				});
			})
		}, '释放内存');

		var btnSysctl = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'click': ui.createHandlerFn(this, function() {
				return callNssReloadSysctl().then(function(res) {
					notify(res && res.ok, 'sysctl 已重载', '重载失败');
					return refreshNow();
				});
			})
		}, '重载 sysctl');

		var btnDetails = E('button', {
			'class': 'btn cbi-button cbi-button-neutral',
			'click': ui.createHandlerFn(this, function() {
				if (detailBox.style.display !== 'none') {
					detailBox.style.display = 'none';
					return;
				}
				return L.resolveDefault(callNssDetails(), {}).then(function(d) {
					d = d || {};
					detailBox.style.display = 'block';
					dom.content(detailBox, [
						E('h4', {}, 'PPE-DS 节点'),
						E('pre', { 'class': 'sbe-pre' }, d.ppe_ds_node_info || '无数据'),
						E('h4', { 'style': 'margin-top:10px' }, 'PPE IPv4 异常 (stats/ecm_ppe_v4_exception_stats)'),
						E('pre', { 'class': 'sbe-pre' }, d.ppe_v4_exceptions || '无数据'),
						E('h4', { 'style': 'margin-top:10px' }, 'PPE IPv6 异常 (stats/ecm_ppe_v6_exception_stats)'),
						E('pre', { 'class': 'sbe-pre' }, d.ppe_v6_exceptions || '无数据'),
						E('h4', { 'style': 'margin-top:10px' }, 'PPE 驱动统计 (common_stats)'),
						E('pre', { 'class': 'sbe-pre' }, d.ppe_common_stats || '无数据')
					]);
				});
			})
		}, '详细诊断');

		return E('div', { 'id': 'sbe-nss-root', 'class': 'cbi-map' }, [
			E('style', {}, STYLE_TEXT),
			E('h2', { 'name': 'content' }, '高通 NSS / PPE 加速'),
			kpiBox,
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'class': 'cbi-section-node sbe-actions' }, [
					btnRefresh, btnDefunct, btnRestartEcm, btnDropMem, btnSysctl, btnDetails
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '加速控制'),
				ctrlBox
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '运行状态'),
				summaryBox
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '加速统计'),
				counterBox
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '有线与 PPPoE 网口'),
				portsBox
			]),
			detailBox
		]);
	}
});
