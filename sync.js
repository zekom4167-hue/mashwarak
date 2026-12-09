/* ==========================================================
   مشوارك — طبقة المزامنة بين الراكب والسائق (Supabase Realtime)
   لو config.js فيه URL ومفتاح anon، الطلب بيتنشر على السيرفر
   والراكب والسائق على جهازين مختلفين بيتزامنوا لحظيًا.
   ========================================================== */
(function () {
  'use strict';
  var M = window.MSW;
  var cfg = window.MSW_CONFIG || {};
  var url = (cfg.SUPABASE_URL || '').trim();
  var key = (cfg.SUPABASE_ANON_KEY || '').trim();
  var client = null;
  var enabled = false;

  function deviceKey() {
    var k = null;
    try { k = localStorage.getItem('mashwarak.device'); } catch (e) {}
    if (!k) {
      k = 'dev-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      try { localStorage.setItem('mashwarak.device', k); } catch (e) {}
    }
    return k;
  }

  if (url && key && window.supabase && window.supabase.createClient) {
    try {
      client = window.supabase.createClient(url, key, { realtime: { params: { eventsPerSecond: 5 } } });
      enabled = true;
    } catch (e) { enabled = false; }
  }

  function code4() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function rowFromRide(ride) {
    return {
      code: ride.code || code4(),
      rider_key: deviceKey(),
      rider_name: (ride.rider && ride.rider.name) || 'راكب مشوارك',
      status: ride.status || 'searching',
      pickup_label: ride.pickup.label,
      pickup_lat: ride.pickup.lat,
      pickup_lng: ride.pickup.lng,
      dropoff_label: ride.dropoff.label,
      dropoff_lat: ride.dropoff.lat,
      dropoff_lng: ride.dropoff.lng,
      stops: ride.stops || [],
      scheduled_at: ride.scheduledAt ? new Date(ride.scheduledAt).toISOString() : null,
      distance_m: Math.round(ride.distanceM || 0),
      duration_s: Math.round(ride.durationS || 0),
      class_key: (ride.fare && ride.fare.classKey) || 'normal',
      fare: ride.fare || {},
      pay_method: ride.payMethod || 'cash'
    };
  }

  function rideFromRow(row, base) {
    var out = JSON.parse(JSON.stringify(base || {}));
    out.remoteId = row.id;
    out.code = row.code;
    out.status = row.status;
    out.pickup = { label: row.pickup_label, lat: row.pickup_lat, lng: row.pickup_lng };
    out.dropoff = { label: row.dropoff_label, lat: row.dropoff_lat, lng: row.dropoff_lng };
    out.stops = row.stops || out.stops || [];
    out.scheduledAt = row.scheduled_at ? new Date(row.scheduled_at).getTime() : out.scheduledAt;
    out.distanceM = row.distance_m;
    out.durationS = row.duration_s;
    out.fare = row.fare || out.fare || {};
    out.payMethod = row.pay_method || out.payMethod || 'cash';
    out.rider = { name: row.rider_name };
    if (row.driver_name || row.driver_car || row.driver_plate) {
      out.driver = {
        name: row.driver_name || 'سائق مشوارك',
        car: row.driver_car || '',
        plate: row.driver_plate || '',
        phone: (out.driver && out.driver.phone) || ''
      };
    }
    out.driver = out.driver || { name: 'سائق مشوارك', car: '', plate: '' };
    out.acceptedAt = row.accepted_at ? new Date(row.accepted_at).getTime() : out.acceptedAt;
    out.startedAt = row.started_at ? new Date(row.started_at).getTime() : out.startedAt;
    out.finishedAt = row.finished_at ? new Date(row.finished_at).getTime() : out.finishedAt;
    out.driverPos = (row.driver_lat != null && row.driver_lng != null) ? { lat: row.driver_lat, lng: row.driver_lng } : out.driverPos;
    out.rating = row.rating != null ? row.rating : out.rating;
    out.riderRating = row.rider_rating != null ? row.rider_rating : out.riderRating;
    out.invoice = row.invoice || out.invoice;
    return out;
  }

  /* ---------- الراكب: إنشاء الطلب ومتابعته ---------- */
  function createRide(ride) {
    if (!enabled) return Promise.resolve(null);
    return client.from('rides').insert(rowFromRide(ride)).select().single().then(function (res) {
      if (res.error) { console.warn('create ride', res.error.message); return null; }
      return res.data;
    });
  }

  function watchRide(remoteId, onRow) {
    if (!enabled || !remoteId) return function () {};
    var ch = client.channel('ride-' + remoteId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rides', filter: 'id=eq.' + remoteId }, function (payload) {
        if (payload.new) onRow(payload.new);
      })
      .subscribe();
    return function () { try { client.removeChannel(ch); } catch (e) {} };
  }

  /* ---------- السائق: الطلبات المفتوحة ---------- */
  function watchOpenRides(onRows) {
    if (!enabled) return function () {};
    var stopped = false;
    function pull() {
      /* الطلبات الأقدم من 10 دقايق بتتجاهل — الراكب اللي قفل التطبيق مش طلب شغّال */
      var fresh = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      client.from('rides').select('*').eq('status', 'searching').gte('created_at', fresh)
        .or('scheduled_at.is.null,scheduled_at.lte.' + new Date().toISOString())
        .order('created_at', { ascending: false }).limit(8)
        .then(function (res) { if (!stopped && !res.error && res.data) onRows(res.data); });
    }
    pull();
    var ch = client.channel('open-rides')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, function () { pull(); })
      .subscribe();
    var timer = setInterval(pull, 8000);
    return function () { stopped = true; clearInterval(timer); try { client.removeChannel(ch); } catch (e) {} };
  }

  /* ---------- السائق: التواجد ---------- */
  function setDriver(d) {
    if (!enabled) return Promise.resolve(null);
    return client.from('drivers').upsert({
      device_key: deviceKey(),
      name: d.name || 'سائق مشوارك',
      car: d.car || '',
      plate: d.plate || '',
      online: !!d.online,
      lat: d.pos ? d.pos.lat : null,
      lng: d.pos ? d.pos.lng : null,
      updated_at: new Date().toISOString()
    }, { onConflict: 'device_key' }).select().single().then(function (res) {
      if (res.error || !res.data) return null;
      try {
        var st = M.state();
        st.driver.serverId = res.data.id;
        M.save(true);
      } catch (e) {}
      return res.data;
    });
  }

  /* عدد السائقين المتاحين دلوقتي على السيرفر */
  function onlineCount() {
    if (!enabled) return Promise.resolve(0);
    /* السائق اللي مابعتش تحديث في آخر 3 دقايق بيتحسب مش متاح (قفل التطبيق مثلًا) */
    var fresh = new Date(Date.now() - 3 * 60 * 1000).toISOString();
    return client.from('drivers').select('id', { count: 'exact', head: true })
      .eq('online', true).gte('updated_at', fresh)
      .then(function (res) { return res.error ? 0 : (res.count || 0); });
  }

  /* مشاوير الراكب من السيرفر (بتفضل موجودة لو غيّر جهازه) */
  function myRides() {
    if (!enabled) return Promise.resolve([]);
    return client.from('rides').select('*').eq('rider_key', deviceKey())
      .order('created_at', { ascending: false }).limit(40)
      .then(function (res) { return res.error ? [] : (res.data || []); });
  }

  /* مشاوير السائق من السيرفر (لأرباحه) */
  function driverRides(driverId) {
    if (!enabled || !driverId) return Promise.resolve([]);
    return client.from('rides').select('*').eq('driver_id', driverId)
      .order('created_at', { ascending: false }).limit(60)
      .then(function (res) { return res.error ? [] : (res.data || []); });
  }

  /* ---------- تحديثات الحالة ---------- */
  function patchRide(remoteId, patch) {
    if (!enabled || !remoteId) return Promise.resolve(null);
    return client.from('rides').update(patch).eq('id', remoteId).then(function (res) {
      if (res.error) console.warn('patch ride', res.error.message);
      return res.data;
    });
  }

  function acceptRide(remoteId, driver) {
    if (!enabled || !remoteId) return Promise.resolve(null);
    var st = M.state();
    /* الدالة دي على السيرفر: أول سائق يقبل بس هو اللي بيكسب، والباقي بيرجع فاضي */
    return client.rpc('accept_ride', {
      p_ride: remoteId,
      p_driver: st.driver.serverId || null,
      p_name: st.driver.name || null,
      p_car: st.driver.car || null,
      p_plate: st.driver.plate || null,
      p_lat: driver && driver.pos ? driver.pos.lat : null,
      p_lng: driver && driver.pos ? driver.pos.lng : null
    }).then(function (res) {
      if (res.error) { console.warn('accept_ride', res.error.message); return null; }
      return res.data;
    });
  }

  /* تقييم الراكب للسائق */
  function rateDriver(remoteId, stars) {
    return patchRide(remoteId, { rating: Math.max(1, Math.min(5, Number(stars) || 0)) });
  }

  /* تقييم السائق للراكب */
  function rateRider(remoteId, stars) {
    return patchRide(remoteId, { rider_rating: Math.max(1, Math.min(5, Number(stars) || 0)) });
  }

  /* إلغاء المشوار على السيرفر — من غير كده الطلب يفضل ظاهر للسواقين */
  function cancelRide(remoteId) {
    if (!enabled || !remoteId) return Promise.resolve(null);
    return client.from('rides').update({ status: 'canceled' })
      .eq('id', remoteId).in('status', ['searching', 'accepted', 'arrived'])
      .select('id,status')
      .then(function (res) {
        if (res.error) { console.warn('cancelRide', res.error.message); return null; }
        return (res.data && res.data[0]) || null;
      });
  }

  /* قراءة مشوار واحد بلينكه — لصفحة المتابعة اللي بتتفتح لأي حد */
  function getRide(remoteId) {
    if (!enabled || !remoteId) return Promise.resolve(null);
    return client.from('rides').select('*').eq('id', remoteId).maybeSingle()
      .then(function (res) {
        if (res.error) { console.warn('getRide', res.error.message); return null; }
        return res.data || null;
      });
  }

  function pingLocation(remoteId, pos) {
    return patchRide(remoteId, { driver_lat: pos.lat, driver_lng: pos.lng });
  }

  function finishRide(remoteId, patch) {
    return patchRide(remoteId, patch);
  }

  M.remote = {
    enabled: function () { return enabled; },
    deviceKey: deviceKey,
    client: function () { return client; },
    createRide: createRide,
    watchRide: watchRide,
    watchOpenRides: watchOpenRides,
    rideFromRow: rideFromRow,
    setDriver: setDriver,
    onlineCount: onlineCount,
    myRides: myRides,
    driverRides: driverRides,
    rateDriver: rateDriver,
    rateRider: rateRider,
    patchRide: patchRide,
    acceptRide: acceptRide,
    pingLocation: pingLocation,
    cancelRide: cancelRide,
    getRide: getRide,
    finishRide: finishRide
  };
})();
