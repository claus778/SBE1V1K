'use strict';
'require baseclass';
'require rpc';

var callSysctrlStatus = rpc.declare({
	object: 'luci.sbe_sysctrl',
	method: 'status'
});

return baseclass.extend({
	title: '性能、温控与硬件加速',

	load: function() {
		return L.resolveDefault(callSysctrlStatus(), {});
	},

	render: function(st) {
		if (!st || (!st.cpu && !st.thermal && !st.fan && !st.offload))
			return null;

		var cpu = st.cpu || {};
		var th = st.thermal || {};
		var fan = st.fan || {};
		var off = st.offload || {};

		var cpuStr = cpu.available
			? '%d MHz (%s)'.format(Math.round((cpu.cur_freq || 0) / 1000), cpu.governor || '-')
			: '-';
		var tempStr = (th.fan_zone_temp != null || th.max_temp != null)
			? '%.1f °C（最高 %.1f °C）'.format((th.fan_zone_temp ?? th.max_temp) / 1000, (th.max_temp ?? th.fan_zone_temp) / 1000)
			: '-';
		var fanStr = fan.available
			? '%s RPM ｜ PWM %s (%s 档)'.format(
				fan.rpm != null ? fan.rpm : '-',
				fan.pwm != null ? '%d (%d%%)'.format(fan.pwm, Math.round(fan.pwm * 100 / 255)) : '-',
				fan.cur_state != null ? fan.cur_state : '-')
			: '-';
		var ppeStr = off.ecm_loaded
			? '运行中 ｜ PPE IPv4: %d (TCP %d / UDP %d) ｜ IPv6: %d ｜ SFE: %d'.format(
				off.ppe_v4 || 0, off.ppe_v4_tcp || 0, off.ppe_v4_udp || 0,
				off.ppe_v6 || 0, (off.sfe_v4 || 0) + (off.sfe_v6 || 0))
			: '未加载';
		var dsStr = off.ppe_ds_enabled
			? (off.ppe_ds_nodes != null ? '已启用（%d 个直通节点）'.format(off.ppe_ds_nodes) : '已启用')
			: '未启用';
		var ctStr = (off.conntrack_count != null && off.conntrack_max != null)
			? '%d / %d'.format(off.conntrack_count, off.conntrack_max)
			: '-';

		var fields = [
			'CPU 频率', cpuStr,
			'芯片温度', tempStr,
			'风扇状态', fanStr,
			'高通 PPE 加速', ppeStr,
			'Wi-Fi 7 PPE-DS', dsStr,
			'连接跟踪数', ctStr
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
