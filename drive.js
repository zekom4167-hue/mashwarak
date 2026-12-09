/* مشوارك — شاشة السائق */
(function () {
  'use strict';
  var M = window.MSW;
  var el = M.el, esc = M.esc, money = M.money;

  function header() {
    var s = M.state();
    return '<header class="bar">' +
      '<div class="mm">MM</div>' +
      '<div class="grow"><h1>أنا سائق</h1><p class="sub">' + (s.driver.online ? 'متاح — مستني طلبات' : 'مش متاح دلوقتي') + '</p></div>' +
      '<button class="icon-btn" data-go="history" aria-label="السجل"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/></svg></button>' +
      '<button class="icon-btn" data-go="home" aria-label="رجوع"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>' +
      '</header>';
  }

  function earnings(s) {
    var today = s.driver.today;
    var list = s.history.filter(function (r) {
      return new Date(r.finishedAt || r.createdAt).toDateString() === new Date().toDateString();
    });
    var avg = list.length ? Math.round(today.total / list.length) : 0;
    return '<div class="card" style="margin-top:0">' +
      '<h2>لوحة أرباح النهارده</h2>' +
      '<div class="earn">' +
        '<div class="box"><b>' + money(today.total) + '</b><small>كسبت النهارده (' + esc(M.CURRENCY) + ')</small></div>' +
        '<div class="box"><b>' + today.trips + '</b><small>عدد المشاوير</small></div>' +
      '</div>' +
      '<div class="lines" style="margin-top:10px;padding-top:10px;border-top:1px dashed #2b4257;display:grid;gap:6px">' +
        '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#b6c6da"><span>متوسط المشوار</span><b>' + money(avg) + ' ' + esc(M.CURRENCY) + '</b></div>' +
        '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:#b6c6da"><span>حالة المحفظة</span><b>' + (s.driver.online ? 'شغّال' : 'واقف') + '</b></div>' +
      '</div>' +
      (list.length ? '<div class="hist" style="margin-top:12px">' + list.slice().reverse().slice(0, 4).map(function (r) {
        return '<div class="item"><div class="ic">✓</div><div class="info"><b>' + esc(r.dropoff.label) + '</b>' +
          '<small>' + esc(M.clock(r.finishedAt)) + ' · ' + esc(M.kmText(r.distanceM)) + ' كم</small></div>' +
          '<div class="amount">' + money(r.fare.total) + '</div></div>';
      }).join('') + '</div>' : '<p class="tiny" style="margin-top:10px">لسه مفيش مشاوير مكتملة النهارده.</p>') +
      '<p class="foot">الأرباح دي محسوبة من المشاوير اللي خلصتها في التطبيق على الجهاز ده.</p>' +
      '</div>';
  }

  function sheet(s, ride) {
    var html = '<div class="handle"></div>';

    if (ride && ride.status === 'finished') {
      return html +
        '<div class="status-card" style="border-color:#2f5a4e"><div class="okmark">✓</div>' +
        '<div><b>خلصت المشوار</b><small>' + esc(ride.dropoff.label) + ' · ' + money(ride.fare.total) + ' ' + esc(M.CURRENCY) + ' · ' + (ride.paid === 'wallet' ? 'دفع محفظة' : 'كاش') + '</small></div></div>' +
        '<div class="card" style="margin-top:10px"><h2 style="text-align:center;font-size:13px">قيّم الراكب</h2>' +
        '<div class="stars" id="rateRider">' + [1, 2, 3, 4, 5].map(function (n) {
          return '<button data-rstar="' + n + '" class="' + (ride.riderRating && n <= ride.riderRating ? 'on' : '') + '">★</button>';
        }).join('') + '</div></div>' +
        '<div class="btn-row" style="margin-top:10px"><button class="btn ghost" data-invoice="' + esc(ride.id) + '">الفاتورة</button>' +
        '<button class="btn" id="nextRide">جاهز لمشوار جديد</button></div>';
    }

    if (ride && (ride.status === 'accepted' || ride.status === 'arrived' || ride.status === 'started')) {
      var label = ride.status === 'accepted' ? 'روح لنقطة الركوب' : (ride.status === 'arrived' ? 'مستني الراكب يركب' : 'المشوار شغّال');
      var btn = ride.status === 'accepted' ? '<button class="btn" id="arrivedBtn">وصلت لنقطة الركوب</button>'
        : ride.status === 'arrived' ? '<button class="btn" id="startBtn">بدأت المشوار</button>'
        : '<button class="btn" id="finishBtn">إنهاء المشوار</button>';
      return html +
        '<div class="status-card"><div class="spin"></div><div><b>' + label + '</b><small id="dEta">' + eta(ride) + '</small></div></div>' +
        '<div class="req" style="margin-top:10px;border-color:#2b4257;background:linear-gradient(155deg,#16263b,#111c2d)">' +
          '<div class="top"><b>الراكب: ' + esc(ride.rider.name) + '</b><span class="pill">' + esc(ride.fare.classLabel) + '</span></div>' +
          '<div class="route-line">' +
            '<div class="row"><div class="rail"><span class="dotmark"></span><span class="ln"></span></div><div class="txt"><small>الركوب</small><b>' + esc(ride.pickup.label) + '</b></div></div>' +
            '<div class="row"><div class="rail"><span class="dotmark dest"></span></div><div class="txt"><small>الوصول</small><b>' + esc(ride.dropoff.label) + '</b></div></div>' +
          '</div>' +
          '<div class="lines" style="display:flex;justify-content:space-between;font-size:11.5px;color:#b6c6da">' +
            '<span>' + esc(M.kmText(ride.distanceM)) + ' كم · ' + esc(M.minText(ride.durationS)) + ' دقيقة</span>' +
            '<b style="color:var(--accent)">' + money(ride.fare.total) + ' ' + esc(M.CURRENCY) + '</b></div>' +
        '</div>' + btn;
    }

    if (ride && ride.status === 'searching' && s.driver.online) {
      return html +
        '<div class="req">' +
          '<div class="top"><b>طلب مشوار جديد' + (ride.code ? ' <span class="code-inline" dir="ltr">' + esc(ride.code) + '</span>' : '') + '</b><span class="pill warn"><span class="dot pulse"></span>مستني ردك</span></div>' +
          '<div class="route-line">' +
            '<div class="row"><div class="rail"><span class="dotmark"></span><span class="ln"></span></div><div class="txt"><small>الركوب</small><b>' + esc(ride.pickup.label) + '</b></div></div>' +
            '<div class="row"><div class="rail"><span class="dotmark dest"></span></div><div class="txt"><small>الوصول</small><b>' + esc(ride.dropoff.label) + '</b></div></div>' +
          '</div>' +
          '<div class="lines" style="display:flex;justify-content:space-between;font-size:11.5px;color:#b6c6da;margin-bottom:10px">' +
            '<span>' + esc(M.kmText(ride.distanceM)) + ' كم · ' + esc(M.minText(ride.durationS)) + ' دقيقة · ' + esc(ride.fare.classLabel) + '</span>' +
            '<b style="color:var(--accent)">' + money(ride.fare.total) + ' ' + esc(M.CURRENCY) + '</b></div>' +
          '<div class="btn-row"><button class="btn danger" id="rejectBtn">رفض</button><button class="btn" id="acceptBtn">قبول المشوار</button></div>' +
        '</div>';
    }

    /* فاضي */
    return html +
      '<div class="online-row">' +
        '<div><b>' + (s.driver.online ? 'انت متاح دلوقتي' : 'انزل الشغل') + '</b>' +
        '<small>' + (s.driver.online ? 'الطلبات هتوصلك هنا على طول' : 'شغّل الاستقبال عشان توصلك الطلبات') + '</small></div>' +
        '<button class="switch ' + (s.driver.online ? 'on' : '') + '" id="onlineSwitch" aria-label="تبديل الاتاحة"><i></i></button>' +
      '</div>' +
      (s.openRides && s.openRides.length ? '<div class="pill ok" style="margin-top:8px"><span class="dot pulse"></span>' + s.openRides.length + ' طلب متاح دلوقتي على السيرفر</div>' : '') +
      '<p class="tiny" style="margin-top:10px">' + (s.driver.online
        ? 'مستني طلب من راكب على نفس الجهاز… اطلب مشوار من شاشة الراكب وهتلاقيه هنا.'
        : (ride && ride.status === 'searching'
          ? 'فيه طلب راكب مستني دلوقتي — فعّل «متاح» عشان يظهرلك.'
          : 'فعّل «متاح» الأول، وبعدها طلبات الركاب هتظهر لك.')) + '</p>';
  }

  function eta(ride) {
    if (ride.status === 'accepted') return 'المسافة لنقطة الركوب: ' + M.kmText(ride.approachM || 0) + ' كم';
    if (ride.status === 'arrived') return 'اضغط «بدأت المشوار» لما الراكب يركب';
    return 'باقي ' + M.kmText(ride.distanceM) + ' كم للوصول';
  }

  /* ---------- الخريطة ---------- */
  function setupMap(node, ride) {
    var mapNode = node.querySelector('#map');
    if (!mapNode || !window.L) return;
    var s = M.state();
    var center = s.driver.pos || M.CAIRO, zoom = 14;
    if (ride) {
      center = ride.pickup;
      zoom = 13;
    }
    var map = M.mountMap(mapNode, center, zoom);
    if (!map) return;

    var me = L.marker([s.driver.pos.lat, s.driver.pos.lng], { icon: M.carIcon(), zIndexOffset: 500 }).addTo(map);
    if (!ride) {
      L.circle([s.driver.pos.lat, s.driver.pos.lng], { radius: 900, color: '#22d3a6', weight: 1, fillColor: '#22d3a6', fillOpacity: .08 }).addTo(map);
      return;
    }

    L.marker([ride.pickup.lat, ride.pickup.lng], { icon: M.pinIcon('pick') }).addTo(map);
    L.marker([ride.dropoff.lat, ride.dropoff.lng], { icon: M.pinIcon('dest') }).addTo(map);

    var geo = ride.status === 'started' ? ride.tripGeo : (ride.approachGeo || ride.geo);
    if (geo && geo.length > 1) {
      var line = L.polyline(geo.map(function (c) { return [c[1], c[0]]; }), { color: '#ffd166', weight: 5, opacity: .9, lineJoin: 'round' }).addTo(map);
      try { map.fitBounds(line.getBounds(), { padding: [46, 46], maxZoom: 15, animate: false }); } catch (e) {}
    }

    if (ride.status === 'accepted' || ride.status === 'started' || ride.status === 'arrived') {
      var tick = function () { try {
        if (!M.map()) return;
        var now = Date.now(), f = 0;
        if (ride.status === 'accepted') f = Math.min(1, (now - ride.acceptedAt) / (ride.approachDur || 120000));
        else if (ride.status === 'arrived') f = 1;
        else if (ride.status === 'started') f = Math.min(1, (now - ride.startedAt) / (ride.tripDur || 120000));
        var g = ride.status === 'started' ? ride.tripGeo : ride.approachGeo;
        if (g && g.length) {
          var pt = g[Math.min(g.length - 1, Math.floor(f * (g.length - 1)))];
          me.setLatLng([pt[1], pt[0]]);
        }
        var e = node.querySelector('#dEta');
        if (e && ride.status === 'accepted') e.textContent = 'باقي ' + Math.max(1, Math.round(((ride.approachDur || 120000) * (1 - f)) / 60000)) + ' دقيقة للركوب';
        if (e && ride.status === 'started') e.textContent = 'باقي ' + Math.max(1, Math.round(((ride.tripDur || 120000) * (1 - f)) / 60000)) + ' دقيقة للوصول';
      } catch (e) {} };
      tick();
      window.__msTicker = setInterval(tick, 900);
    }
  }

  /* ---------- إتمام المشوار ---------- */
  function completeRide(ride) {
    var st = M.state();
    ride.status = 'finished';
    ride.finishedAt = Date.now();
    ride.invoice = ride.invoice || M.invoiceNo(ride.finishedAt);
    ride.paid = ride.payMethod;
    if (ride.payMethod === 'wallet') {
      st.wallet.balance = Math.max(0, st.wallet.balance - ride.fare.total);
      st.wallet.txs.unshift({ at: ride.finishedAt, amount: -ride.fare.total, note: 'مشوار إلى ' + ride.dropoff.label });
    }
    st.driver.today.total += ride.fare.total;
    st.driver.today.trips += 1;
    st.history.push(JSON.parse(JSON.stringify(ride)));
    st.ride = ride;
    if (window.__msGpsWatch != null && navigator.geolocation) {
      try { navigator.geolocation.clearWatch(window.__msGpsWatch); } catch (e) {}
      window.__msGpsWatch = null;
    }
    M.save();
  }

  /* ---------- الشاشة ---------- */
  function viewDrive() {
    var s = M.state();
    var ride = s.ride;
    var remoteReq = null;
    if (!ride && M.remote && M.remote.enabled() && s.openRides && s.openRides.length) {
      remoteReq = M.remote.rideFromRow(s.openRides[0], {
        id: 'remote-' + s.openRides[0].id, createdAt: Date.now(),
        fare: s.openRides[0].fare || {}, rider: { name: s.openRides[0].rider_name },
        driver: { name: s.driver.name, car: s.driver.car, plate: s.driver.plate }
      });
    }

    if (remoteReq) ride = remoteReq;
    var node = el('<div class="screen">' + header() +
      '<div class="mapwrap"><div id="map"></div>' +
      '<div class="map-flag"><span class="dot ' + (s.driver.online ? 'pulse' : '') + '"></span>' +
      (ride ? esc({
        searching: 'فيه طلب جديد مستني ردك',
        accepted: 'روح لنقطة الركوب',
        arrived: 'مستني الراكب يركب',
        started: 'المشوار شغّال',
        finished: 'خلصت المشوار'
      }[ride.status] || 'مشوار شغّال') : (s.driver.online ? 'متاح لاستقبال الطلبات' : 'مش متاح')) + '</div></div>' +
      '<section class="sheet" id="sheet">' + sheet(s, ride) + earnings(s) + '</section></div>');

    node.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]');
      if (g) { M.go(g.getAttribute('data-go')); return; }

      if (e.target.closest('#onlineSwitch')) {
        var st = M.state();
        st.driver.online = !st.driver.online;
        if (M.remote && M.remote.enabled()) M.remote.setDriver({ online: st.driver.online, name: st.driver.name, car: st.driver.car, plate: st.driver.plate, pos: st.driver.pos });
        M.save();
        M.render(true);
        M.toast(st.driver.online ? 'انت متاح دلوقتي' : 'قفلت الاستقبال');
        return;
      }
      if (e.target.closest('#acceptBtn')) {
        var st1 = M.state();
        if (!st1.ride && remoteReq) {
          var rr = remoteReq;
          rr.status = 'accepted';
          rr.acceptedAt = Date.now();
          rr.remoteId = st1.openRides && st1.openRides[0] ? st1.openRides[0].id : null;
          rr.code = st1.openRides && st1.openRides[0] ? st1.openRides[0].code : rr.code;
          rr.driver = { name: st1.driver.name, car: st1.driver.car, plate: st1.driver.plate, phone: st1.driver.phone };
          st1.ride = rr;
          st1.openRides = [];
          M.save();
          M.render(true);
          if (rr.remoteId) {
            M.remote.acceptRide(rr.remoteId, { pos: st1.driver.pos });
            if (window.__msStartGPS) window.__msStartGPS(rr.remoteId);
          }
          return;
        }
        if (!st1.ride) return;
        var r = st1.ride;
        r.status = 'accepted';
        r.acceptedAt = Date.now();
        var drv = st1.driver.pos;
        M.fetchRoute({ lat: drv.lat, lng: drv.lng }, r.pickup).then(function (a) {
          var st2 = M.state();
          if (!st2.ride || st2.ride.id !== r.id) return;
          st2.ride.approachGeo = a.geo;
          st2.ride.approachM = a.distanceM;
          st2.ride.approachDur = Math.min(150000, Math.max(60000, a.durationS * 1000));
          M.save(true);
          M.render(true);
        });
        r.approachGeo = [[drv.lng, drv.lat], [r.pickup.lng, r.pickup.lat]];
        r.approachDur = 90000;
        r.approachM = M.haversine({ lat: drv.lat, lng: drv.lng }, r.pickup);
        M.save();
        M.render(true);
        return;
      }
      if (e.target.closest('#rejectBtn')) {
        var st3 = M.state();
        if (st3.ride) { st3.ride = null; M.save(); M.render(true); M.toast('رفضت الطلب'); }
        return;
      }
      if (e.target.closest('#arrivedBtn')) {
        var st4 = M.state();
        st4.ride.status = 'arrived';
        if (st4.ride.remoteId && M.remote && M.remote.enabled()) M.remote.patchRide(st4.ride.remoteId, { status: 'arrived' });
        M.save(); M.render(true); return;
      }
      if (e.target.closest('#startBtn')) {
        var st5 = M.state();
        var r5 = st5.ride;
        r5.status = 'started';
        r5.startedAt = Date.now();
        if (r5.remoteId && M.remote && M.remote.enabled()) M.remote.patchRide(r5.remoteId, { status: 'started', started_at: new Date().toISOString() });
        M.fetchRoute(r5.pickup, r5.dropoff).then(function (t) {
          var st6 = M.state();
          if (!st6.ride || st6.ride.id !== r5.id) return;
          st6.ride.tripGeo = t.geo;
          st6.ride.tripDur = Math.min(180000, Math.max(90000, t.durationS * 1000));
          M.save(true);
          M.render(true);
        });
        r5.tripGeo = r5.geo;
        r5.tripDur = 120000;
        M.save();
        M.render(true);
        return;
      }
      if (e.target.closest('#finishBtn')) {
        var st7 = M.state();
        if (st7.ride) {
          var fin = st7.ride;
          if (fin.remoteId && M.remote && M.remote.enabled()) {
            M.remote.patchRide(fin.remoteId, { status: 'finished', finished_at: new Date().toISOString(), invoice: fin.invoice || M.invoiceNo(), fare: fin.fare });
          }
          completeRide(fin);
          M.render(true); M.toast('تم إنهاء المشوار');
        }
        return;
      }
      if (e.target.closest('#nextRide')) {
        var st8 = M.state();
        st8.ride = null;
        M.save(); M.render(true); return;
      }
      var rs = e.target.closest('[data-rstar]');
      if (rs) {
        var st9 = M.state();
        if (st9.ride) { st9.ride.riderRating = parseInt(rs.getAttribute('data-rstar'), 10); M.save(); M.render(true); }
        return;
      }
      var inv = e.target.closest('[data-invoice]');
      if (inv) { M.go('invoice?id=' + inv.getAttribute('data-invoice')); return; }
    });

    if (M.remote && M.remote.enabled()) {
      if (!window.__msDriveWatch) {
        window.__msDriveWatch = M.remote.watchOpenRides(function (rows) {
          var st = M.state();
          var before = (st.openRides || []).length;
          st.openRides = rows || [];
          M.save(true);
          if (!before && st.openRides.length && st.driver.online && !st.ride) {
            try { if (navigator.vibrate) navigator.vibrate([120, 60, 120]); } catch (e) {}
            beep();
          }
          if (M.currentRoute() === 'drive') M.render(true);
        });
      }
      M.remote.setDriver({ online: s.driver.online, name: s.driver.name, car: s.driver.car, plate: s.driver.plate, pos: s.driver.pos });
    }

    M.views.__afterMap = function () { setupMap(node, ride); };
    return node;
  }

  /* صوت تنبيه بسيط من غير أي ملفات */
  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.value = 0.06;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      setTimeout(function () { try { o.stop(); ctx.close(); } catch (e) {} }, 220);
    } catch (e) {}
  }

  /* بث موقع السائق الحقيقي أثناء المشوار */
  function startGPS(remoteId) {
    if (!navigator.geolocation || !remoteId) return;
    if (window.__msGpsWatch != null) return;
    var last = 0;
    window.__msGpsWatch = navigator.geolocation.watchPosition(function (pos) {
      var st = M.state();
      st.driver.pos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      M.save(true);
      var now = Date.now();
      if (now - last > 5000 && M.remote && M.remote.enabled()) {
        last = now;
        M.remote.pingLocation(remoteId, st.driver.pos);
      }
    }, function () {}, { enableHighAccuracy: true, maximumAge: 4000, timeout: 12000 });
  }
  window.__msStartGPS = startGPS;

  M.views.drive = viewDrive;
  M.completeRide = completeRide;
})();
