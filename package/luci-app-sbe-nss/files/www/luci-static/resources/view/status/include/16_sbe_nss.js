'use strict';
'require baseclass';
'require rpc';

var callNssStatus = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'status'
});

return baseclass.extend({
	title: '高通 NSS / PPE 加速',

	load: function() {
		return L.resolveDefault(callNssStatus(), {});
	},

	render: function(st) {
		if (!st || (!st.ecm && !st.ppe && !st.conntrack))
			return null;

		var ecm = st.ecm || {};
		var ppe = st.ppe || {};
		var sfe = st.sfe || {};
		var ds = st.ppe_ds || {};
		var drv = st.ppe_drv || {};
		var ct = st.conntrack || {};
		var ports = Array.isArray(st.ports) ? st.ports : [];

		var warnNotes = [];
		if (ecm.loaded && ecm.wifi_plugin_loaded === false)
			warnNotes.push('缺少 qca_wifi_nss_plugins');
		if (st.tc_present === false)
			warnNotes.push('缺少 tc');
		var badQdiscs = ports.filter(function(p) { return p.qdisc && p.qdisc !== 'noqueue'; });
		if (badQdiscs.length > 0)
			warnNotes.push('非 noqueue: ' + badQdiscs.map(function(p) { return p.name + '(' + p.qdisc + ')'; }).join(', '));
		var v4Req = drv.v4_create_req;
		var v4FailConn = drv.v4_create_fail_conn;
		if (v4Req >= 20 && v4FailConn != null && (v4FailConn * 100 / v4Req) >= 30)
			warnNotes.push('IPv4 连接填充失败 %.0f%%'.format(v4FailConn * 100 / v4Req));

		var sfeTotal = sfe.v4_total == null && sfe.v6_total == null ? '-' : (sfe.v4_total || 0) + (sfe.v6_total || 0);
		var ppeStr = ecm.loaded
			? 'IPv4 %s · IPv6 %s · SFE %s%s'.format(
				ppe.v4_total == null ? '-' : ppe.v4_total, ppe.v6_total == null ? '-' : ppe.v6_total, sfeTotal,
				warnNotes.length ? (' [告警: ' + warnNotes.join(' / ') + ']') : '')
			: '未加载';
		var dsStr = ds.enabled
			? (ds.nodes != null ? '已启用 (%d 节点)'.format(ds.nodes) : '已启用')
			: '未启用';
		var ctStr = (ct.count != null && ct.max != null)
			? '%d / %d'.format(ct.count, ct.max)
			: '-';

		var fields = [
			'PPE 加速', ppeStr,
			'PPE-DS', dsStr,
			'Conntrack', ctStr,
			'详情', E('a', { 'href': L.url('admin', 'network', 'sbe_nss') }, '高通 NSS 加速')
		];

		var table = E('table', { 'class': 'table' });
		for (var i = 0; i < fields.length; i += 2) {
			table.appendChild(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, [ fields[i] ]),
				E('td', { 'class': 'td left' }, [ fields[i + 1] ])
			]));
		}

		return table;
	}
});
