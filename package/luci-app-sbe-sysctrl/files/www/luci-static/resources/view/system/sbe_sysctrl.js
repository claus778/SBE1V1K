'use strict';
'require view';
'require form';
'require rpc';
'require poll';
'require uci';
'require dom';

var callSysctrlStatus = rpc.declare({
	object: 'luci.sbe_sysctrl',
	method: 'status'
});

var GOV_LABELS = {
	performance:  'performance（性能优先，锁定最高频）',
	schedutil:    'schedutil（调度器动态调频，推荐平衡）',
	ondemand:     'ondemand（按需动态调频，OEM 方案）',
	conservative: 'conservative（保守渐进调频）',
	powersave:    'powersave（节能模式，锁定最低频）',
	userspace:    'userspace（用户空间手动）'
};

function fmtFreq(khz) {
	if (khz == null)
		return '-';
	return (khz >= 1000000)
		? '%.2f GHz (%d MHz)'.format(khz / 1000000, Math.round(khz / 1000))
		: '%d MHz'.format(Math.round(khz / 1000));
}

function fmtTemp(mc) {
	if (mc == null)
		return '-';
	return '%.1f °C'.format(mc / 1000);
}

function renderStatusTable(st) {
	var cpu = st.cpu || {};
	var th = st.thermal || {};
	var fan = st.fan || {};
	var off = st.offload || {};

	var pwmStr = (fan.pwm != null)
		? '%d / 255 (%d%%)'.format(fan.pwm, Math.round(fan.pwm * 100 / 255))
		: '-';
	var stateStr = (fan.cur_state != null && fan.max_state != null)
		? '%d / %d 档 (%s)'.format(fan.cur_state, fan.max_state, fan.policy || '-')
		: (fan.policy || '-');
	var rangeStr = (cpu.min_freq != null && cpu.max_freq != null)
		? '%d MHz ~ %d MHz'.format(Math.round(cpu.min_freq / 1000), Math.round(cpu.max_freq / 1000))
		: '-';
	var tempStr = '%s（最高传感器：%s）'.format(fmtTemp(th.fan_zone_temp), fmtTemp(th.max_temp));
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

	var rows = [
		[ 'CPU 当前频率', cpu.available ? fmtFreq(cpu.cur_freq) : '内核未启用 cpufreq' ],
		[ 'CPU 调频策略 / 范围', cpu.available ? '%s ｜ %s'.format(cpu.governor || '-', rangeStr) : '-' ],
		[ 'SoC 核心温度', tempStr ],
		[ '风扇转速 / PWM', fan.available ? '%s RPM ｜ PWM %s'.format(fan.rpm != null ? fan.rpm : '-', pwmStr) : '未检测到 PWM 风扇' ],
		[ '温控档位 / 模式', fan.available ? stateStr : '-' ],
		[ '高通 PPE 硬件加速', ppeStr ],
		[ 'Wi-Fi 7 PPE-DS 直通', dsStr ],
		[ '连接跟踪数 (Conntrack)', ctStr ]
	];

	return E('table', { 'class': 'table' }, rows.map(function(r) {
		return E('tr', { 'class': 'tr' }, [
			E('td', { 'class': 'td left', 'width': '33%' }, [ E('strong', r[0]) ]),
			E('td', { 'class': 'td left' }, [ r[1] ])
		]);
	}));
}

return view.extend({
	load: function() {
		return Promise.all([
			L.resolveDefault(callSysctrlStatus(), {}),
			uci.load('sbe_sysctrl')
		]);
	},

	render: function(data) {
		var st = data[0] || {};
		var cpu = st.cpu || {};
		var statusBox = E('div', { 'id': 'sbe_sysctrl_status' }, renderStatusTable(st));

		poll.add(function() {
			return L.resolveDefault(callSysctrlStatus(), {}).then(function(res) {
				dom.content(statusBox, renderStatusTable(res || {}));
			});
		}, 3);

		var m = new form.Map('sbe_sysctrl', 'CPU 调频与风扇控制',
			'针对 IPQ9574 (SBE1V1K) 的 Kryo CPU 调频策略与 PWM 风扇温控配置。修改后点击「保存并应用」立即生效。');

		/* CPU frequency section */
		var sCpu = m.section(form.NamedSection, 'cpufreq', 'cpufreq', 'CPU 调频设置');
		sCpu.anonymous = true;

		var o = sCpu.option(form.Flag, 'enabled', '启用 CPU 调频配置');
		o.default = '1';
		o.rmempty = false;

		o = sCpu.option(form.ListValue, 'governor', '调频策略 (Governor)');
		var govs = (Array.isArray(cpu.available_governors) && cpu.available_governors.length)
			? cpu.available_governors
			: [ 'schedutil', 'ondemand', 'performance', 'conservative', 'powersave' ];
		govs.forEach(function(g) {
			o.value(g, GOV_LABELS[g] || g);
		});
		o.default = 'schedutil';
		o.depends('enabled', '1');

		var freqs = (Array.isArray(cpu.available_frequencies) && cpu.available_frequencies.length)
			? cpu.available_frequencies.slice().sort(function(a, b) { return a - b; })
			: [];

		o = sCpu.option(form.ListValue, 'minfreq', '最低频率');
		o.value('', '硬件默认（最低）');
		freqs.forEach(function(f) {
			o.value(String(f), fmtFreq(f));
		});
		o.depends('enabled', '1');

		o = sCpu.option(form.ListValue, 'maxfreq', '最高频率');
		o.value('', '硬件默认（最高）');
		freqs.forEach(function(f) {
			o.value(String(f), fmtFreq(f));
		});
		o.depends('enabled', '1');

		o = sCpu.option(form.Value, 'up_threshold', '升频负载阈值 (%)',
			'仅在 ondemand / conservative 策略下生效，CPU 占用超过该百分比时升频。');
		o.datatype = 'range(11,99)';
		o.placeholder = '50';
		o.depends({ enabled: '1', governor: 'ondemand' });
		o.depends({ enabled: '1', governor: 'conservative' });

		/* Fan control section */
		var sFan = m.section(form.NamedSection, 'fan', 'fan', 'PWM 风扇温控设置');
		sFan.anonymous = true;

		o = sFan.option(form.ListValue, 'mode', '风扇控制模式');
		o.value('auto', '自动温控（出厂四档曲线：40 / 50 / 65 / 80 °C）');
		o.value('custom', '自定义四档温控曲线（内核 step_wise）');
		o.value('manual', '手动固定转速（PWM 0~255，≥85°C 自动全速保护）');
		o.default = 'auto';

		o = sFan.option(form.Value, 'trip_silent', '0 档静音温度 (°C)', 'PWM = 36，默认 40°C');
		o.datatype = 'range(30,80)';
		o.default = '40';
		o.depends('mode', 'custom');

		o = sFan.option(form.Value, 'trip_low', '1 档低速温度 (°C)', 'PWM = 72，默认 50°C');
		o.datatype = 'range(32,84)';
		o.default = '50';
		o.depends('mode', 'custom');

		o = sFan.option(form.Value, 'trip_med', '2 档中速温度 (°C)', 'PWM = 128，默认 65°C');
		o.datatype = 'range(34,88)';
		o.default = '65';
		o.depends('mode', 'custom');

		o = sFan.option(form.Value, 'trip_high', '3 档全速温度 (°C)', 'PWM = 255，默认 80°C');
		o.datatype = 'range(36,92)';
		o.default = '80';
		o.depends('mode', 'custom');

		o = sFan.option(form.Value, 'manual_pwm', '手动 PWM 占空比 (0 ~ 255)',
			'0 为停转，36 约静音，128 约半速，255 为全速。当 SoC 温度 ≥ 85°C 时保护守护进程会强制拉满至 255，降至 75°C 以下自动恢复。');
		o.datatype = 'range(0,255)';
		o.default = '128';
		o.depends('mode', 'manual');

		return m.render().then(function(mapEl) {
			var statusSection = E('div', { 'class': 'cbi-section' }, [
				E('h3', '实时状态'),
				statusBox
			]);
			var descr = mapEl.querySelector('.cbi-map-descr');
			if (descr && descr.nextSibling)
				mapEl.insertBefore(statusSection, descr.nextSibling);
			else
				mapEl.insertBefore(statusSection, mapEl.firstChild);
			return mapEl;
		});
	}
});
