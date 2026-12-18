package com.yasin.yasya

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.Uri
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.time.LocalDate
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min

// ---------------------------------------------------------------- KONUM

object LocationSync : LocationListener {
    var last by mutableStateOf<Location?>(null)
    private var running = false
    private var lastSent = 0L
    @SuppressLint("MissingPermission")
    fun start(c: Context) {
        val lm = c.getSystemService(LocationManager::class.java) ?: return
        val ok = c.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
        if (!ok) return
        listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER).forEach { p ->
            runCatching { lm.getLastKnownLocation(p)?.let { if (last == null || it.time > (last?.time ?: 0)) last = it } }
        }
        if (running) return
        running = true
        // Pil dostu: GPS yok, sadece ağ/Wi-Fi konumu; en sık 2 dakikada bir ya da 100 m'de bir
        runCatching { lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 120_000L, 100f, this, c.mainLooper) }
        last?.let { send(it) }
    }
    /** Uygulama arka plana geçince konumu bırak */
    fun stop(c: Context) {
        if (!running) return
        running = false
        runCatching { c.getSystemService(LocationManager::class.java)?.removeUpdates(this) }
    }
    override fun onLocationChanged(l: Location) { last = l; send(l) }
    private fun send(l: Location) {
        if (!Store.paired || System.currentTimeMillis() - lastSent < 30_000) return
        lastSent = System.currentTimeMillis()
        Model.scope.launch { runCatching { Api.location(l.latitude, l.longitude, l.accuracy) } }
    }
    @Deprecated("") override fun onStatusChanged(p: String?, s: Int, e: android.os.Bundle?) {}
    override fun onProviderEnabled(p: String) {}
    override fun onProviderDisabled(p: String) {}
}

// ---------------------------------------------------------------- FOTOĞRAF YÜKLEME

/** Uzun kenar 1600 px, %82 JPEG, base64 */
suspend fun jpegBase64(c: Context, uri: Uri): Triple<String, Int, Int>? = loadBitmap(c, uri)?.toJpegBase64()

@Composable fun PhotoScreen() {
    var today by remember { mutableStateOf<JSONObject?>(null) }
    var camera by remember { mutableStateOf(false) }
    var sending by remember { mutableStateOf(false) }
    var viewing by remember { mutableStateOf<Int?>(null) }
    var month by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var dayOpen by remember { mutableStateOf<JSONObject?>(null) }
    val scope = rememberCoroutineScope()
    val ym = remember { java.time.YearMonth.now(ISTANBUL) }
    suspend fun load() {
        runCatching { today = Api.obj("/photos/today") }
        runCatching { month = Api.obj("/album/$ym").a("days").objs() }
    }
    LaunchedEffect(Unit) { load() }
    fun send(j: Triple<String, Int, Int>, caption: String) {
        sending = true
        scope.launch {
            val first = today?.o(Model.me) == null
            runCatching { Api.post("/photos", JSONObject().put("image", j.first).put("width", j.second).put("height", j.third).put("caption", caption)) }
                .onSuccess { Model.notice = if (first) "Günün fotoğrafı gönderildi" else "Yeni an paylaşıldı"; Sounds.chime() }
                .onFailure { Model.error = it.message }
            sending = false; load(); Model.refresh()
        }
    }
    // çek → not ekle → gönder (iOS'taki ile aynı sıra); galeri de kameranın içinde
    if (camera) {
        androidx.compose.ui.window.Dialog(onDismissRequest = { camera = false },
            properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
            YasyaCamera(onClose = { camera = false }) { bmp, caption -> camera = false; scope.launch { send(bmp.toJpegBase64(), caption) } }
        }
    }
    val all = today?.a("all")?.objs().orEmpty()
    viewing?.let { i -> PhotoViewer(all, i, today?.str("day"), onClose = { viewing = null }) { scope.launch { load(); Model.refresh() } } }
    dayOpen?.let { d -> PhotoViewer(d.a("all").objs(), 0, d.str("day"), onClose = { dayOpen = null }) { scope.launch { load() } } }
    fun open(p: JSONObject?) { if (p != null && !p.optBoolean("locked")) viewing = all.indexOfFirst { it.optInt("id") == p.optInt("id") && it.optString("kind") == p.optString("kind") }.takeIf { it >= 0 } }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        T("Günün fotoğrafı", 28, FontWeight.ExtraBold)
        T("İkiniz de atınca ikisi yan yana açılır. Sonra gün boyu istediğiniz kadar an paylaşın.", 13, color = C.mute)
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.kraft).padding(vertical = 18.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
            listOf(Model.me to -4f, Model.partner to 3f).forEach { (u, r) ->
                val shot = today?.o(u)
                val item = all.firstOrNull { it.optString("user") == u && it.optString("kind") == "daily" }
                Column(Modifier.rotate(r).width(140.dp).background(Color.White).padding(7.dp).tap("foto.polaroid") { open(item) }) {
                    Box(Modifier.fillMaxWidth().height(150.dp).background(C.paper), contentAlignment = Alignment.Center) {
                        when {
                            shot != null && !shot.optBoolean("locked") -> AsyncImage(Api.image(shot.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                            shot?.optBoolean("locked") == true -> Icon(Icons.Filled.Lock, null, tint = C.mute)
                            else -> Icon(Icons.Filled.PhotoCamera, null, tint = C.kraft)
                        }
                    }
                    T(nameOf(u).uppercase(TR), 12, FontWeight.ExtraBold, C.of(u), modifier = Modifier.padding(top = 4.dp))
                }
            }
        }
        // bugünün bütün anları
        if (all.size > 2 || all.any { it.str("kind") == "moment" }) {
            T("Bugünün anları · ${all.size}", 13, FontWeight.ExtraBold, C.brown)
            Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                all.forEach { p ->
                    val locked = p.optBoolean("locked")
                    Column(Modifier.width(92.dp).background(Color.White).padding(5.dp).tap("foto.an") { open(p) }) {
                        Box(Modifier.fillMaxWidth().height(100.dp).background(C.kraft), contentAlignment = Alignment.Center) {
                            if (!locked) AsyncImage(Api.image(p.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                            else Icon(Icons.Filled.Lock, null, tint = C.mute)
                            val n = p.a("reactions").length()
                            if (n > 0) T(p.a("reactions").objs().mapNotNull { it.str("e") ?: "🐱" }.takeLast(3).joinToString(""), 12,
                                modifier = Modifier.align(Alignment.BottomEnd).padding(3.dp).clip(RoundedCornerShape(50)).background(Color.White).padding(horizontal = 4.dp))
                        }
                        Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(6.dp).clip(CircleShape).background(C.of(p.optString("user")))); Spacer(Modifier.width(4.dp))
                            T(timeOf(p.optString("at")), 10, FontWeight.Bold, C.mute)
                        }
                    }
                }
            }
        }
        val first = today?.o(Model.me) == null
        Pill(if (sending) "Gönderiliyor…" else if (first) "Fotoğraf çek" else "Yeni an çek", icon = Icons.Filled.PhotoCamera, modifier = Modifier.fillMaxWidth()) { if (!sending) camera = true }
        // aylık kolaj takvimi: bir güne dokununca o günün fotoğrafları açılır
        val byDay = month.associateBy { it.optString("day") }
        Row(verticalAlignment = Alignment.Bottom) {
            T(ym.format(java.time.format.DateTimeFormatter.ofPattern("MMMM", TR)).replaceFirstChar { it.titlecase(TR) } + " kolajları", 17, FontWeight.ExtraBold)
            Spacer(Modifier.weight(1f)); T("${month.count { it.optBoolean("complete") }} gün tamam", 12, color = C.mute)
        }
        Row(Modifier.fillMaxWidth()) { listOf("Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz").forEach { T(it, 10, FontWeight.Bold, C.mute, Modifier.weight(1f), align = androidx.compose.ui.text.style.TextAlign.Center) } }
        val lead = ym.atDay(1).dayOfWeek.value - 1
        val cells = List(lead) { 0 } + (1..ym.lengthOfMonth()).toList()
        cells.chunked(7).forEach { week ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                week.forEach { d ->
                    val key = if (d > 0) ym.atDay(d).toString() else ""
                    val info = byDay[key]
                    val shots = info?.a("all")?.objs().orEmpty().filter { !it.optBoolean("locked") }
                    Box(Modifier.weight(1f).height(46.dp).clip(RoundedCornerShape(8.dp))
                        .then(if (d > 0 && shots.isEmpty()) Modifier.border(1.5.dp, C.line, RoundedCornerShape(8.dp)) else Modifier)
                        .tap("foto.takvim") { if (shots.isNotEmpty()) dayOpen = info }) {
                        if (d > 0 && shots.isNotEmpty()) {
                            val a = info?.o("asya"); val y = info?.o("yasin")
                            if (info?.optBoolean("complete") == true) Row(Modifier.fillMaxSize()) {
                                listOf(a, y).forEach { s -> AsyncImage(Api.image(s?.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.weight(1f).fillMaxHeight().background(C.kraft)) }
                            } else AsyncImage(Api.image(shots.last().str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize().background(C.kraft))
                            if (shots.size > 2) T("${shots.size}", 8, FontWeight.ExtraBold, Color.White,
                                Modifier.align(Alignment.BottomEnd).padding(2.dp).clip(RoundedCornerShape(50)).background(C.burg).padding(horizontal = 4.dp))
                        }
                        if (d > 0) T("$d", 9, FontWeight.ExtraBold, if (shots.isNotEmpty()) Color.White else C.mute, Modifier.padding(3.dp))
                    }
                }
                repeat(7 - week.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        Spacer(Modifier.height(20.dp))
    }
}

// ---------------------------------------------------------------- İLÇELER

data class District(val name: String, val rings: List<List<Pair<Double, Double>>>, val cx: Double, val cy: Double)

object Istanbul {
    var shapes: List<District> = emptyList()
    fun load(c: Context) {
        if (shapes.isNotEmpty()) return
        val arr = JSONArray(c.assets.open("istanbul-ilceler.json").bufferedReader().readText())
        shapes = arr.objs().map { d ->
            val rings = d.getJSONArray("rings").let { rs -> (0 until rs.length()).map { i -> rs.getJSONArray(i).let { r -> (0 until r.length()).map { j -> r.getJSONArray(j).let { p -> p.getDouble(0) to p.getDouble(1) } } } } }
            val big = rings.maxBy { it.size }
            District(d.getString("name"), rings, big.sumOf { it.first } / big.size, big.sumOf { it.second } / big.size)
        }
    }
    val names get() = shapes.map { it.name }.sortedWith(compareBy(java.text.Collator.getInstance(TR)) { it })
    fun center(n: String) = shapes.firstOrNull { it.name == n }?.let { it.cx to it.cy }
    const val LON0 = 27.95; const val LAT1 = 41.60; const val S = 700.0
    val K = cos(Math.toRadians(41.0))
    fun pt(lon: Double, lat: Double) = Offset(((lon - LON0) * K * S).toFloat(), ((LAT1 - lat) * S).toFloat())
    fun geo(o: Offset) = (LAT1 - o.y / S) to (LON0 + o.x / (K * S))
    fun districtAt(o: Offset): String? {
        val (lat, lng) = geo(o)
        return shapes.firstOrNull { d -> d.rings.any { inRing(lng, lat, it) } }?.name
    }
    private fun inRing(x: Double, y: Double, r: List<Pair<Double, Double>>): Boolean {
        var c = false; var j = r.size - 1
        for (i in r.indices) {
            val (xi, yi) = r[i]; val (xj, yj) = r[j]
            if ((yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c
            j = i
        }
        return c
    }
}

// ---------------------------------------------------------------- HARİTA

@OptIn(ExperimentalMaterial3Api::class)
@Composable fun MapScreen(go: (Route) -> Unit) {
    val ctx = LocalContext.current
    remember { Istanbul.load(ctx) }
    var data by remember { mutableStateOf<JSONObject?>(null) }
    var loc by remember { mutableStateOf<JSONObject?>(null) }
    var scale by remember { mutableFloatStateOf(1.7f) }
    var pan by remember { mutableStateOf(Offset.Zero) }
    var sheet by remember { mutableStateOf<String?>(null) }
    var addPlaceAt by remember { mutableStateOf<Pair<Double, Double>?>(null) }
    var placeMode by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    suspend fun load() { runCatching { data = Api.obj("/map/overview") }; runCatching { loc = Api.obj("/location") } }
    LaunchedEffect(Unit) { LocationSync.start(ctx); load() }
    val stamps = data?.a("stamps")?.objs() ?: emptyList()
    val stamped = stamps.map { it.optString("district") }.toSet()
    val tints = listOf(Color(0xFFF7F1E4), Color(0xFFF2E9D8), Color(0xFFF5EDE2), Color(0xFFEFE6D3))

    Box(Modifier.fillMaxSize().background(Color(0xFFCFE2E2))) {
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val w = constraints.maxWidth.toFloat(); val h = constraints.maxHeight.toFloat()
            val center = Istanbul.pt(29.0, 41.035)
            val density = androidx.compose.ui.platform.LocalDensity.current.density
            val sc = scale * density
            val origin = Offset(w / 2 - center.x * sc, h * 0.45f - center.y * sc) + pan
            fun toScreen(o: Offset) = origin + o * sc
            fun toMap(p: Offset) = (p - origin) / sc
            Canvas(Modifier.fillMaxSize()
                .pointerInput(Unit) { detectTransformGestures { _, p, z, _ -> scale = (scale * z).coerceIn(0.6f, 9f); pan += p } }
                .pointerInput(placeMode, origin, sc) { detectTapGestures { p ->
                    val m = toMap(p)
                    if (placeMode) { addPlaceAt = Istanbul.geo(m); placeMode = false }
                    else Istanbul.districtAt(m)?.let { sheet = it }
                } }) {
                Istanbul.shapes.forEachIndexed { i, d ->
                    val path = Path()
                    d.rings.forEach { r -> r.forEachIndexed { k, (lo, la) -> val o = toScreen(Istanbul.pt(lo, la)); if (k == 0) path.moveTo(o.x, o.y) else path.lineTo(o.x, o.y) }; path.close() }
                    val on = d.name in stamped
                    drawPath(path, if (on) Color(0xFFC4D8AE) else tints[i % tints.size])
                    drawPath(path, Color.White, style = Stroke(3f))
                }
            }
            // ilçe adları ve pullar
            Istanbul.shapes.forEach { d ->
                val o = toScreen(Istanbul.pt(d.cx, d.cy))
                val on = d.name in stamped
                Box(Modifier.offset { androidx.compose.ui.unit.IntOffset((o.x - 60 * density).toInt(), (o.y - 12 * density).toInt()) }.width(120.dp).height(24.dp), contentAlignment = Alignment.Center) {
                    if (on) T(d.name, 11, FontWeight.ExtraBold, C.burg, Modifier.clip(RoundedCornerShape(50)).border(2.dp, C.burg, RoundedCornerShape(50)).background(C.paper.copy(alpha = 0.9f)).padding(horizontal = 8.dp, vertical = 2.dp))
                    else if (scale > 1.2f) T(d.name, 9, FontWeight.SemiBold, Color(0xFFA08F78))
                }
            }
            // anılar
            data?.a("memories")?.objs()?.forEachIndexed { i, m ->
                val la = m.dbl("lat"); val lo = m.dbl("lng")
                val p = if (la != null && lo != null) Istanbul.pt(lo, la) else m.str("district")?.let { Istanbul.center(it) }?.let { Istanbul.pt(it.first, it.second) + Offset(18f + (i % 3) * 14f, -16f) }
                if (p != null) {
                    val o = toScreen(p)
                    AsyncImage(Api.image(m.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.offset { androidx.compose.ui.unit.IntOffset((o.x - 20 * density).toInt(), (o.y - 20 * density).toInt()) }
                        .rotate(((m.optInt("id") * 37) % 13 - 6).toFloat()).size(40.dp).background(Color.White).padding(3.dp))
                }
            }
            // gidilecek yerler
            data?.a("places")?.objs()?.filter { it.optString("status") != "begenmedik" }?.forEach { pl ->
                val o = toScreen(Istanbul.pt(pl.optDouble("lng"), pl.optDouble("lat")))
                Column(Modifier.offset { androidx.compose.ui.unit.IntOffset((o.x - 40 * density).toInt(), (o.y - 30 * density).toInt()) }.width(80.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(if (pl.optString("status") == "gidilecek") Icons.Filled.Place else Icons.Filled.CheckCircle, null, tint = if (pl.optString("status") == "gidilecek") C.burg else C.leaf, modifier = Modifier.size(26.dp))
                    T(pl.optString("name"), 9, FontWeight.Bold, maxLines = 1, modifier = Modifier.clip(RoundedCornerShape(50)).background(Color.White).padding(horizontal = 5.dp))
                }
            }
            // kediler: ben ve o
            val mine = LocationSync.last?.let { it.latitude to it.longitude } ?: loc?.o("me")?.let { w -> w.dbl("lat")?.let { la -> w.dbl("lng")?.let { lo -> la to lo } } }
            val theirs = loc?.o("partner")?.takeIf { it.optBoolean("known") }?.let { w -> w.dbl("lat")?.let { la -> w.dbl("lng")?.let { lo -> la to lo } } }
            listOf(Triple(Model.me, mine, "sen"), Triple(Model.partner, theirs, nameOf(Model.partner))).forEach { (u, ll, label) ->
                if (ll != null) {
                    val o = toScreen(Istanbul.pt(ll.second, ll.first))
                    Column(Modifier.offset { androidx.compose.ui.unit.IntOffset((o.x - 30 * density).toInt(), (o.y - 30 * density).toInt()) }.width(60.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.size(42.dp).clip(CircleShape).background(Color.White).border(3.dp, C.of(u), CircleShape), contentAlignment = Alignment.Center) { CatImage("$u-steps", 40.dp) }
                        T(label, 9, FontWeight.Bold, Color.White, Modifier.clip(RoundedCornerShape(50)).background(C.of(u)).padding(horizontal = 6.dp))
                    }
                }
            }
        }
        // üst çubuk
        Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.clip(RoundedCornerShape(16.dp)).background(Color.White).padding(horizontal = 14.dp, vertical = 7.dp)) {
                T("Haritamız", 20, FontWeight.ExtraBold)
                T("${stamped.size}/39 ilçe · ${data?.a("memories")?.length() ?: 0} anı", 11, FontWeight.SemiBold, C.mute)
            }
            Spacer(Modifier.weight(1f))
            CircleButton(Icons.Filled.CenterFocusStrong, Color.White, size = 42.dp) { scale = 1.7f; pan = Offset.Zero }
            Spacer(Modifier.width(8.dp))
            CircleButton(Icons.Filled.AddLocationAlt, C.burg, Color.White, size = 42.dp) { placeMode = true }
        }
        // alt kart
        Column(Modifier.align(Alignment.BottomCenter).padding(12.dp)) {
            if (placeMode) Row(Modifier.fillMaxWidth().padding(bottom = 8.dp).clip(RoundedCornerShape(50)).background(C.ink).padding(14.dp)) {
                T("Gitmek istediğin yere dokun", 13, FontWeight.Bold, Color.White); Spacer(Modifier.weight(1f)); T("Vazgeç", 12, FontWeight.Bold, Color.White, Modifier.tap { placeMode = false })
            }
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.paper).padding(14.dp)) {
                val meD = loc?.o("me")?.str("district"); val pD = loc?.o("partner")?.str("district")
                T(listOfNotNull(meD?.let { "Sen $it" } ?: if (LocationSync.last == null) "Konum izni ver, haritada görün" else null,
                    pD?.let { "${nameOf(Model.partner)} $it" }, loc?.o("distance")?.dbl("km")?.let { "${fmt(it)} km" }).joinToString(" · "), 12, FontWeight.Bold, maxLines = 1)
                Row(Modifier.padding(top = 8.dp).tap { go(Route.Pasaport) }, verticalAlignment = Alignment.CenterVertically) {
                    Column { T("Pasaport", 14, FontWeight.ExtraBold); T("${stamped.size}/39 pul", 10, FontWeight.SemiBold, C.mute) }
                    Spacer(Modifier.width(10.dp))
                    Row(Modifier.weight(1f).horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        stamps.forEach { st -> Stamp(st.optString("district"), st.str("first_day")) }
                    }
                    Icon(Icons.Filled.ChevronRight, null, tint = C.mute)
                }
            }
        }
    }
    sheet?.let { d ->
        ModalBottomSheet(onDismissRequest = { sheet = null }, containerColor = C.paper) {
            DistrictSheet(d, stamps.firstOrNull { it.optString("district") == d }) { sheet = null; scope.launch { load() } }
        }
    }
    addPlaceAt?.let { (lat, lng) ->
        var name by remember { mutableStateOf("") }
        AlertDialog(onDismissRequest = { addPlaceAt = null },
            title = { T("Buraya gidelim", 18, FontWeight.ExtraBold) },
            text = { Column { T(Istanbul.districtAt(Istanbul.pt(lng, lat)) ?: "İstanbul", 13, FontWeight.Bold, C.leaf); OutlinedTextField(name, { name = it.take(80) }, placeholder = { T("Neresi?", 13, color = C.mute) }) } },
            confirmButton = { TextButton({
                if (name.isNotBlank()) scope.launch { runCatching { Api.post("/places", JSONObject().put("name", name).put("lat", lat).put("lng", lng)) }.onFailure { Model.error = it.message }; load() }
                addPlaceAt = null
            }) { T("Ekle", 14, FontWeight.Bold, C.burg) } },
            dismissButton = { TextButton({ addPlaceAt = null }) { T("Vazgeç", 14) } })
    }
}

@Composable fun Stamp(district: String, day: String?) {
    Column(Modifier.rotate((district.length * 7 % 17 - 8).toFloat()).size(50.dp).clip(CircleShape).background(C.paper).border(2.dp, C.burg, CircleShape),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        T(district.uppercase(TR), 7, FontWeight.ExtraBold, C.burg, maxLines = 1)
        T(day?.let { runCatching { LocalDate.parse(it).format(java.time.format.DateTimeFormatter.ofPattern("d MMM yy", TR)) }.getOrNull() } ?: "", 7, FontWeight.Bold, C.burg)
    }
}

@Composable fun DistrictSheet(d: String, stamp: JSONObject?, changed: () -> Unit) {
    var mems by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var title by remember { mutableStateOf("") }
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    suspend fun load() { runCatching { mems = Api.arr("/memories?district=" + java.net.URLEncoder.encode(d, "UTF-8")).objs() } }
    LaunchedEffect(d) { load() }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            val j = jpegBase64(ctx, uri) ?: return@launch
            runCatching { Api.post("/memories", JSONObject().put("image", j.first).put("width", j.second).put("height", j.third).put("title", title).put("district", d)) }
                .onFailure { Model.error = it.message }
            title = ""; load(); changed()
        }
    }
    Column(Modifier.padding(horizontal = 20.dp).padding(bottom = 30.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        T(d, 26, FontWeight.ExtraBold)
        if (stamp != null) T("Pul · ${stamp.str("first_day") ?: ""}${stamp.str("note")?.let { " · $it" } ?: ""}", 13, FontWeight.Bold, C.leaf)
        else T("Henüz birlikte gelmediniz. Buraya bir anı eklerseniz pulu kazanırsınız.", 12, color = C.mute)
        if (mems.isNotEmpty()) {
            T("Burada çektiklerimiz", 15, FontWeight.ExtraBold)
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                mems.forEach { m -> Polaroid(m, 110) }
            }
        }
        OutlinedTextField(title, { title = it.take(80) }, placeholder = { T("Anı başlığı (isteğe bağlı)", 13, color = C.mute) }, modifier = Modifier.fillMaxWidth())
        Pill("Bu ilçeye fotoğraf ekle", icon = Icons.Filled.AddAPhoto, modifier = Modifier.fillMaxWidth()) {
            pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        }
    }
}

@Composable fun Polaroid(m: JSONObject, size: Int, onClick: (() -> Unit)? = null) {
    Column(Modifier.rotate(((m.optInt("id") * 37) % 9 - 4).toFloat()).width(size.dp).background(Color.White).border(1.dp, C.line).padding(5.dp)
        .then(if (onClick != null) Modifier.tap(onClick = onClick) else Modifier)) {
        AsyncImage(Api.image(m.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().height((size * 0.95).dp).background(C.kraft))
        T(m.str("title") ?: m.str("district") ?: " ", 10, FontWeight.SemiBold, maxLines = 1, modifier = Modifier.padding(top = 3.dp))
    }
}

// ---------------------------------------------------------------- ANI KUTUSU

@Composable fun MemoriesScreen() {
    var list by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var open by remember { mutableStateOf<JSONObject?>(null) }
    var district by remember { mutableStateOf<String?>(null) }
    var title by remember { mutableStateOf("") }
    var choosing by remember { mutableStateOf(false) }
    val ctx = LocalContext.current
    remember { Istanbul.load(ctx) }
    val scope = rememberCoroutineScope()
    suspend fun load() { runCatching { list = Api.arr("/memories").objs() } }
    LaunchedEffect(Unit) { load() }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            val j = jpegBase64(ctx, uri) ?: return@launch
            val body = JSONObject().put("image", j.first).put("width", j.second).put("height", j.third).put("title", title)
            district?.let { body.put("district", it) } ?: LocationSync.last?.let { body.put("lat", it.latitude).put("lng", it.longitude) }
            runCatching { Api.post("/memories", body) }.onFailure { Model.error = it.message }
            title = ""; district = null; load()
        }
    }
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Row(verticalAlignment = Alignment.Bottom) { T("Anı kutumuz", 28, FontWeight.ExtraBold); Spacer(Modifier.weight(1f)); T("${list.size} anı", 12, FontWeight.Bold, C.burg) }
        Card(Modifier.padding(vertical = 10.dp)) {
            OutlinedTextField(title, { title = it.take(80) }, placeholder = { T("Başlık (ör. Moda'da gün batımı)", 13, color = C.mute) }, modifier = Modifier.fillMaxWidth())
            Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                T("Yer: ", 13, FontWeight.SemiBold)
                T(district ?: "şu anki konumum", 13, FontWeight.Bold, C.burg, Modifier.tap { choosing = true })
                Spacer(Modifier.weight(1f))
                Pill("Fotoğraf ekle", icon = Icons.Filled.AddAPhoto, height = 40.dp) { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
            }
        }
        LazyVerticalGrid(GridCells.Fixed(2), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalArrangement = Arrangement.spacedBy(16.dp), contentPadding = PaddingValues(bottom = 30.dp)) {
            items(list, key = { it.optInt("id") }) { m -> Polaroid(m, 160) { open = m } }
        }
    }
    if (choosing) AlertDialog(onDismissRequest = { choosing = false }, title = { T("İlçe seç", 18, FontWeight.ExtraBold) },
        text = { Column(Modifier.height(380.dp).verticalScroll(rememberScrollState())) {
            T("Şu anki konumum", 14, FontWeight.Bold, C.leaf, Modifier.fillMaxWidth().tap { district = null; choosing = false }.padding(8.dp))
            Istanbul.names.forEach { n -> T(n, 14, modifier = Modifier.fillMaxWidth().tap { district = n; choosing = false }.padding(8.dp)) }
        } }, confirmButton = {})
    open?.let { m ->
        AlertDialog(onDismissRequest = { open = null }, confirmButton = { TextButton({ open = null }) { T("Kapat", 14, FontWeight.Bold) } },
            dismissButton = { TextButton({ scope.launch { runCatching { Api.raw("DELETE", "/memories/${m.optInt("id")}") }; open = null; load() } }) { T("Sil", 14, FontWeight.Bold, C.burg) } },
            text = { Column {
                AsyncImage(Api.image(m.str("url")), null, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxWidth().heightIn(max = 380.dp))
                T(m.str("title") ?: "Anı", 18, FontWeight.ExtraBold, modifier = Modifier.padding(top = 8.dp))
                T(listOfNotNull(m.str("day")?.let { dayTitle(it) }, m.str("district")).joinToString(" · "), 12, color = C.mute)
            } })
    }
}

// ---------------------------------------------------------------- PASAPORT

@Composable fun PassportScreen() {
    var p by remember { mutableStateOf<JSONObject?>(null) }
    LaunchedEffect(Unit) { runCatching { p = Api.obj("/passport") } }
    val ds = p?.a("districts")?.objs() ?: emptyList()
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        T("Pasaport", 28, FontWeight.ExtraBold); T("${p?.optInt("stamped") ?: 0}/39 ilçe", 13, FontWeight.Bold, C.burg)
        LazyVerticalGrid(GridCells.Fixed(3), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp), contentPadding = PaddingValues(vertical = 14.dp)) {
            items(ds, key = { it.optString("district") }) { d ->
                val on = d.optBoolean("stamped")
                Column(Modifier.height(96.dp).clip(RoundedCornerShape(14.dp)).background(if (on) Color.White else C.kraft.copy(alpha = 0.4f)).padding(6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                    if (on) Stamp(d.optString("district"), d.str("firstDay")) else T(d.optString("district"), 11, FontWeight.SemiBold, C.mute)
                    if (on) d.str("note")?.let { T(it, 9, FontWeight.Bold, C.burg, maxLines = 1) }
                }
            }
        }
    }
}
