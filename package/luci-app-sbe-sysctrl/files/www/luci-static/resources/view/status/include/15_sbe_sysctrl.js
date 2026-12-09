'use strict';
'require baseclass';
'require rpc';

var callSysctrlStatus = rpc.declare({
	object: 'luci.sbe_sysctrl',
	method: 'status'
});

return baseclass.extend({
	title: '性能与温控',

	load: function() {
		return L.resolveDefault(callSysctrlStatus(), {});
	},

	render: function(st) {
		if (!st || (!st.cpu && !st.thermal && !st.fan))
			return null;

		var cpu = st.cpu || {};
		var th = st.thermal || {};
		var fan = st.fan || {};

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

		var fields = [
			'CPU 频率', cpuStr,
			'芯片温度', tempStr,
			'风扇状态', fanStr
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
