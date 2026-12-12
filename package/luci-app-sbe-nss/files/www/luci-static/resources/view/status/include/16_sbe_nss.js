'use strict';
'require baseclass';
'require rpc';

var callNssStatus = rpc.declare({
	object: 'luci.sbe_nss',
	method: 'status'
});

return baseclass.extend({
	title: '高通 NSS / PPE 硬件加速',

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
		var ct = st.conntrack || {};

		var ppeStr = ecm.loaded
			? '运行中 ｜ PPE IPv4: %d (TCP %d / UDP %d) ｜ IPv6: %d ｜ SFE: %d'.format(
				ppe.v4_total || 0, ppe.v4_tcp || 0, ppe.v4_udp || 0,
				ppe.v6_total || 0, (sfe.v4_total || 0) + (sfe.v6_total || 0))
			: '未加载';
		var dsStr = ds.enabled
			? (ds.nodes != null ? '已启用（%d 个直通节点）'.format(ds.nodes) : '已启用')
			: '未启用';
		var ctStr = (ct.count != null && ct.max != null)
			? '%d / %d'.format(ct.count, ct.max)
			: '-';

		var fields = [
			'高通 PPE 加速', ppeStr,
			'Wi-Fi 7 PPE-DS', dsStr,
			'连接跟踪数', ctStr,
			'详细监控与运维', E('a', { 'href': L.url('admin', 'network', 'sbe_nss') }, '进入「网络 → 高通 NSS 加速」')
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
