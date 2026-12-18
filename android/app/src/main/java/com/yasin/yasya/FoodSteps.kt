package com.yasin.yasya

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.outlined.People
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.focus.focusRequester
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.cos
import kotlin.math.sin

val TR: Locale = Locale.forLanguageTag("tr-TR")
fun fmt(v: Double?): String = v?.let { if (it % 1.0 == 0.0) it.toInt().toString() else String.format(TR, "%.1f", it) } ?: "–"
fun Int.tr(): String = String.format(TR, "%,d", this)

val FOODS = listOf("ev" to "Evde/yurtta", "disarida" to "Dışarıda", "siparis" to "Sipariş", "tatli" to "Tatlı", "atistirmalik" to "Atıştırmalık", "kahve" to "Kahve/çay")
val LOKMA = mapOf("ev" to "0,8", "disarida" to "1,2", "siparis" to "1,5", "tatli" to "1,2", "atistirmalik" to "0,6", "kahve" to "0,3")

@Composable fun FoodScreen() {
    var stats by remember { mutableStateOf<JSONObject?>(null) }
    var logs by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var together by remember { mutableStateOf(false) }
    var asking by remember { mutableStateOf<Pair<String, String>?>(null) }
    val scope = rememberCoroutineScope()
    suspend fun load() {
        runCatching { stats = Api.obj("/food/stats?days=7") }
        runCatching { logs = Api.arr("/food?days=7").objs() }
    }
    asking?.let { (k, title) ->
        FoodAskDialog(title, together, onDismiss = { asking = null }) { item, price, place ->
            asking = null
            val t = together; together = false
            scope.launch {
                runCatching { Api.food(k, t, item, price, place) }
                    .onSuccess { Model.notice = "${item.ifBlank { title }} kaydedildi" + if (t) " (ikinize)" else "" }
                    .onFailure { Model.error = it.message }
                load(); Model.refresh()
            }
        }
    }
    LaunchedEffect(Unit) { load() }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
        Row(verticalAlignment = Alignment.Bottom, modifier = Modifier.padding(top = 12.dp)) {
            Column(Modifier.weight(1f)) { T("Ne yedin?", 30, FontWeight.ExtraBold); T("Her porsiyon kediye bir lokma", 13, color = C.mute) }
            CatImage("asya-food", 70.dp); CatImage("yasin-food", 70.dp)
        }
        Row(Modifier.padding(top = 12.dp).fillMaxWidth().height(54.dp).clip(RoundedCornerShape(16.dp)).background(if (together) C.leaf else Color.White)
            .border(BorderStroke(2.dp, if (together) Color.Transparent else C.kraft), RoundedCornerShape(16.dp)).tap { together = !together }.padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically) {
            Icon(if (together) Icons.Filled.CheckCircle else Icons.Outlined.People, null, tint = if (together) Color.White else C.ink)
            Spacer(Modifier.width(10.dp))
            Column {
                T("Birlikte yiyoruz", 13, FontWeight.Bold, if (together) Color.White else C.ink)
                T(if (together) "${nameOf(Model.partner)}'a da aynı porsiyon yazılacak" else "Açarsan ikinize birden yazılır", 11, color = if (together) Color.White else C.mute)
            }
        }
        FOODS.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(top = 12.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                row.forEach { (k, title) ->
                    Box(Modifier.size(100.dp).clip(CircleShape).background(Color.White).border(BorderStroke(7.dp, if (k == "siparis") C.leaf else C.kraft), CircleShape)
                        .tap("yemek.$k") { asking = k to title }, contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) { T(title, 12, FontWeight.Bold, maxLines = 1); T("${LOKMA[k]} lokma", 10, FontWeight.SemiBold, C.mute) }
                    }
                }
            }
        }
        // adisyon
        val a = stats?.o("per")?.o("asya"); val y = stats?.o("per")?.o("yasin")
        Box(Modifier.padding(top = 22.dp, start = 6.dp, end = 6.dp)) {
            Column(Modifier.fillMaxWidth().background(Color.White).padding(18.dp)) {
                T("Yasya lokantası", 16, FontWeight.ExtraBold, modifier = Modifier.align(Alignment.CenterHorizontally))
                T("Adisyon · son 7 gün", 11, color = C.mute, modifier = Modifier.align(Alignment.CenterHorizontally))
                Dash()
                Line("Asya", "${fmt(a?.dbl("score"))} lokma"); Line("Yasin", "${fmt(y?.dbl("score"))} lokma")
                Line("Sipariş", "${a?.o("byKind")?.optInt("siparis") ?: 0} · ${y?.o("byKind")?.optInt("siparis") ?: 0}")
                Line("Harcama", "${a?.optInt("spent") ?: 0} · ${y?.optInt("spent") ?: 0} ₺")
                Line("Birlikte yenen", "${stats?.optInt("togetherMeals") ?: 0} öğün")
                T("Birlikte: \"Birlikte yiyoruz\" açıkken girilenler ya da yarım saat içinde aynı yerden girilenler sayılır.", 10, color = C.mute)
                Dash()
                Line("Toplam", "${fmt((a?.dbl("score") ?: 0.0) + (y?.dbl("score") ?: 0.0))} lokma", true)
            }
            stats?.str("obur")?.let { o ->
                Column(Modifier.align(Alignment.TopEnd).rotate(-14f).size(78.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.9f))
                    .border(3.dp, C.burg, CircleShape), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                    T("En obur", 10, FontWeight.Bold, C.burg); T(nameOf(o), 17, FontWeight.ExtraBold, C.burg); T("bu hafta", 9, FontWeight.SemiBold, C.burg)
                }
            }
        }
        // kayıtlar
        T("Bu hafta ne yedik", 18, FontWeight.ExtraBold, modifier = Modifier.padding(top = 24.dp, bottom = 8.dp))
        if (logs.isEmpty()) T("Henüz kayıt yok. Bir tabağa dokun.", 12, color = C.mute)
        logs.groupBy { it.optString("day") }.toSortedMap(compareByDescending { it }).forEach { (day, rows) ->
            T(dayTitle(day), 12, FontWeight.Bold, C.brown, modifier = Modifier.padding(top = 8.dp, bottom = 4.dp))
            rows.forEach { r ->
                Row(Modifier.padding(bottom = 6.dp).fillMaxWidth().heightIn(min = 44.dp).clip(RoundedCornerShape(12.dp)).background(Color.White).padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    T(timeOf(r.optString("created_at")), 12, FontWeight.Bold, C.mute, Modifier.width(44.dp))
                    Box(Modifier.size(8.dp).clip(CircleShape).background(C.of(r.optString("user")))); Spacer(Modifier.width(6.dp))
                    T(nameOf(r.optString("user")), 13, FontWeight.Bold); Spacer(Modifier.width(6.dp))
                    val kindT = FOODS.firstOrNull { it.first == r.optString("kind") }?.second ?: r.optString("kind")
                    val item = r.str("item")
                    Column(Modifier.weight(1f).padding(vertical = 4.dp)) {
                        T(item ?: kindT, 13, if (item != null) FontWeight.SemiBold else FontWeight.Normal, maxLines = 1)
                        val sub = listOfNotNull(if (item != null) kindT else null, r.str("place"), if (r.str("note") == "birlikte") "birlikte" else null).joinToString(" · ")
                        if (sub.isNotEmpty()) T(sub, 10, color = C.mute, maxLines = 1)
                    }
                    r.dbl("amount")?.takeIf { it > 0 }?.let { T("${it.toInt()} ₺", 12, FontWeight.Bold, C.burg); Spacer(Modifier.width(8.dp)) }
                    if (r.optString("user") == Model.me) Icon(Icons.Filled.Close, null, tint = C.mute, modifier = Modifier.size(18.dp).tap {
                        scope.launch { runCatching { Api.raw("DELETE", "/food/${r.optInt("id")}") }; load() }
                    })
                }
            }
        }
        Spacer(Modifier.height(30.dp))
    }
}

@Composable private fun Dash() = Canvas(Modifier.fillMaxWidth().padding(vertical = 8.dp).height(2.dp)) {
    drawLine(C.kraft, Offset(0f, 0f), Offset(size.width, 0f), 4f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(14f, 10f)))
}
@Composable private fun Line(a: String, b: String, bold: Boolean = false) = Row(Modifier.fillMaxWidth().height(28.dp), verticalAlignment = Alignment.CenterVertically) {
    T(a, 13, if (bold) FontWeight.ExtraBold else FontWeight.SemiBold); Spacer(Modifier.weight(1f)); T(b, 13, if (bold) FontWeight.ExtraBold else FontWeight.Bold)
}

fun dayTitle(d: String): String {
    val date = runCatching { LocalDate.parse(d) }.getOrNull() ?: return d
    val today = LocalDate.now(ISTANBUL)
    return when (date) { today -> "Bugün"; today.minusDays(1) -> "Dün"; else -> date.format(DateTimeFormatter.ofPattern("d MMMM EEEE", TR)) }
}
fun timeOf(isoStr: String): String = runCatching {
    java.time.Instant.parse(isoStr).atZone(ISTANBUL).format(DateTimeFormatter.ofPattern("HH:mm"))
}.getOrDefault("")

// ---------------------------------------------------------------- ADIM

/** Telefonun adım sayacı (açılıştan beri toplam) → günlük adım */
object StepSync : SensorEventListener {
    private var started = false
    var today by mutableIntStateOf(0)
    fun start(c: Context) {
        if (started) return
        val sm = c.getSystemService(SensorManager::class.java) ?: return
        val s = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return
        started = sm.registerListener(this, s, SensorManager.SENSOR_DELAY_UI)
    }
    override fun onSensorChanged(e: SensorEvent) { record(e.values[0].toInt()) }

    /**
     * Sayaç telefon açıldığından beri toplam adımı verir. Günün tabanı eskiden "uygulamanın o gün ilk okuması"ydı;
     * uygulama öğlen açılınca sabah atılan adımlar kayboluyordu. Artık taban, bir önceki günün SON okuması
     * (arka planda 15 dakikada bir okunuyor), telefon yeniden başlatıldıysa 0.
     */
    @Synchronized fun record(total: Int) {
        val day = LocalDate.now(ISTANBUL).toString()
        val p = Store.prefs
        val lastDay = p.getString("stepDay", null)
        val lastTotal = p.getInt("stepLast", -1)
        var base = p.getInt("stepBase", total)
        var carry = if (p.getString("stepCarryDay", null) == day) p.getInt("stepCarry", 0) else 0
        when {
            lastDay == null -> base = total                                        // ilk kurulum: önceki adımları bilemeyiz
            lastDay != day -> {
                // Gün döndü. Son okuma gece yarısından çok önceyse (telefon arka planı uyuttuysa) aradaki adımlar
                // zamana göre paylaştırılır: gece yarısından önceki kısmı düne, sonrası bugüne. Eskiden hepsi bugüne yazılıyordu.
                val yCarry = if (p.getString("stepCarryDay", null) == lastDay) p.getInt("stepCarry", 0) else 0
                val now = System.currentTimeMillis()
                val midnight = LocalDate.now(ISTANBUL).atStartOfDay(ISTANBUL).toInstant().toEpochMilli()
                val lastAt = p.getLong("stepLastAt", 0L)
                var yesterday = (lastTotal - base).coerceAtLeast(0) + yCarry
                if (lastTotal in 0..total) {
                    val delta = total - lastTotal
                    val todayPart = when {
                        lastAt <= 0L || now <= lastAt -> 0                                  // ne zaman okunduğu bilinmiyor: bugüne yazma
                        lastAt >= midnight - 10 * 60_000L -> delta                           // gece yarısına yakın okunmuş
                        else -> (delta.toLong() * (now - midnight) / (now - lastAt)).toInt()
                    }.coerceIn(0, delta)
                    yesterday += delta - todayPart
                    base = total - todayPart
                } else base = 0                                                              // gece telefon yeniden başlamış
                p.edit().putString("stepPrevDay", lastDay).putInt("stepPrev", yesterday).apply()
                carry = 0
            }
            total < lastTotal -> { carry += (lastTotal - base).coerceAtLeast(0); base = 0 }       // telefon yeniden başladı
        }
        today = (total - base).coerceAtLeast(0) + carry
        p.edit().putString("stepDay", day).putInt("stepLast", total).putLong("stepLastAt", System.currentTimeMillis()).putInt("stepBase", base)
            .putString("stepCarryDay", day).putInt("stepCarry", carry).putInt("stepToday", today).apply()
    }
    override fun onAccuracyChanged(s: Sensor?, a: Int) {}

    /** Sensörden tek bir okuma al (arka plan işi için) */
    suspend fun readOnce(c: Context): Int? {
        val sm = c.getSystemService(SensorManager::class.java) ?: return null
        val s = sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return null
        return kotlinx.coroutines.withTimeoutOrNull(10_000) {
            kotlinx.coroutines.suspendCancellableCoroutine { cont ->
                val l = object : SensorEventListener {
                    override fun onSensorChanged(e: SensorEvent) { sm.unregisterListener(this); if (cont.isActive) cont.resumeWith(Result.success(e.values[0].toInt())) }
                    override fun onAccuracyChanged(s: Sensor?, a: Int) {}
                }
                sm.registerListener(l, s, SensorManager.SENSOR_DELAY_FASTEST)
                cont.invokeOnCancellation { sm.unregisterListener(l) }
            }
        }
    }

    /** Bugünün sayısı (kayıtlı gün bugün değilse 0: dünün sayısı asla bugüne yazılmaz) */
    fun todaySteps(): Int {
        val p = Store.prefs
        return if (p.getString("stepDay", null) == LocalDate.now(ISTANBUL).toString()) p.getInt("stepToday", 0) else 0
    }

    suspend fun push(c: Context) {
        start(c)
        readOnce(c)?.let { record(it) }   // önce sayacı oku (gün dönmüşse taban burada yenilenir)
        sendPending()
    }

    /** Sunucuya gün belirterek gönder; Android sayacı o günün doğrusu olduğu için azaltabilir (force) */
    suspend fun sendPending() {
        if (!Store.paired) return
        val p = Store.prefs
        val prevDay = p.getString("stepPrevDay", null)
        if (prevDay != null) {
            runCatching { Api.steps(p.getInt("stepPrev", 0), prevDay) }.onSuccess { p.edit().remove("stepPrevDay").apply() }
        }
        val day = p.getString("stepDay", null) ?: return
        if (day == LocalDate.now(ISTANBUL).toString()) runCatching { Api.steps(p.getInt("stepToday", 0), day) }
    }

    /** Her gece 23:57 civarı sayaç okunsun (Xiaomi arka plan işlerini uyutsa da alarm uyandırır) */
    fun scheduleMidnight(c: Context) {
        val am = c.getSystemService(android.app.AlarmManager::class.java) ?: return
        val pi = android.app.PendingIntent.getBroadcast(c, 57, android.content.Intent(c, MidnightReceiver::class.java),
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE)
        var t = java.time.ZonedDateTime.now(ISTANBUL).withHour(23).withMinute(57).withSecond(0)
        if (!t.isAfter(java.time.ZonedDateTime.now(ISTANBUL))) t = t.plusDays(1)
        am.setAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, t.toInstant().toEpochMilli(), pi)
    }

    /** 15 dakikada bir arka planda sayaç okunur: gece yarısı tabanı doğru kalır, adımlar sunucuya gider */
    fun schedule(c: Context) {
        val req = androidx.work.PeriodicWorkRequestBuilder<StepWorker>(15, java.util.concurrent.TimeUnit.MINUTES).build()
        androidx.work.WorkManager.getInstance(c).enqueueUniquePeriodicWork("steps", androidx.work.ExistingPeriodicWorkPolicy.KEEP, req)
        scheduleMidnight(c)
    }
}

class StepWorker(ctx: Context, params: androidx.work.WorkerParameters) : androidx.work.CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        BatterySync.push(applicationContext)   // pil her 15 dakikada bir (adım izni olmasa da)
        if (androidx.core.content.ContextCompat.checkSelfPermission(applicationContext, android.Manifest.permission.ACTIVITY_RECOGNITION)
            != android.content.pm.PackageManager.PERMISSION_GRANTED && android.os.Build.VERSION.SDK_INT >= 29) return Result.success()
        StepSync.readOnce(applicationContext)?.let { StepSync.record(it) }
        StepSync.sendPending()
        return Result.success()
    }
}

@Composable fun StepsScreen() {
    var st by remember { mutableStateOf<JSONObject?>(null) }
    val ctx = androidx.compose.ui.platform.LocalContext.current
    LaunchedEffect(Unit) { StepSync.push(ctx); runCatching { st = Api.obj("/steps?days=7") } }
    val todayObj = st?.o("today")
    fun steps(u: String) = todayObj?.optInt(u) ?: Model.summary?.o("steps")?.o("today")?.optInt(u) ?: 0
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.padding(top = 12.dp)) { T("Adım yarışı", 30, FontWeight.ExtraBold); T("Bitiş çizgisi 10.000 adım · yürüdükçe kedi incelir", 13, color = C.mute) }
        Box(Modifier.fillMaxWidth().height(240.dp).clip(RoundedCornerShape(24.dp)).background(C.sage)) {
            Canvas(Modifier.fillMaxSize().padding(32.dp)) {
                drawRoundRect(Color(0xFFC9A07A), size = size, cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height / 2), style = Stroke(56f))
                drawRoundRect(Color.White.copy(alpha = 0.8f), size = size, cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height / 2),
                    style = Stroke(4f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(16f, 14f))))
            }
            Column(Modifier.align(Alignment.Center), horizontalAlignment = Alignment.CenterHorizontally) {
                T("Aradaki fark", 12, FontWeight.SemiBold, C.darkLeaf)
                T(kotlin.math.abs(steps("asya") - steps("yasin")).tr(), 30, FontWeight.ExtraBold)
                T("adım", 12, FontWeight.SemiBold, C.darkLeaf)
            }
            BoxWithConstraints(Modifier.fillMaxSize()) {
                val w = maxWidth; val h = maxHeight
                listOf("asya", "yasin").forEach { u ->
                    val t = (steps(u) / 10000.0).coerceAtMost(1.0)
                    val ang = -Math.PI / 2 - 0.25 + 2 * Math.PI * t
                    val rx = (w.value - 64) / 2; val ry = (h.value - 64) / 2
                    val x = w.value / 2 + rx * cos(ang) - 30; val y = h.value / 2 + ry * sin(ang) - 30
                    Box(Modifier.offset(x.dp, y.dp).size(60.dp).clip(CircleShape).background(Color.White).border(3.dp, C.of(u), CircleShape), contentAlignment = Alignment.Center) {
                        CatImage("$u-steps", 56.dp)
                    }
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("yasin", "asya").forEach { u ->
                Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(C.ink).padding(12.dp)) {
                    T(nameOf(u), 13, FontWeight.Bold, Color.White)
                    T(steps(u).tr(), 26, FontWeight.ExtraBold, Color.White)
                    T(Model.summary?.o("cats")?.o(u)?.o("weights")?.o("steps")?.str("label") ?: "", 11, FontWeight.Bold, if (u == "asya") Color(0xFFE39AAE) else Color(0xFFE8A75A))
                }
            }
        }
        val series = st?.a("series")?.objs() ?: emptyList()
        if (series.isNotEmpty()) Card {
            T("Son 7 gün", 13, FontWeight.Bold)
            val mx = series.maxOf { maxOf(it.optInt("asya"), it.optInt("yasin")) }.coerceAtLeast(1)
            Row(Modifier.fillMaxWidth().height(80.dp).padding(top = 8.dp), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.Bottom) {
                series.forEach { d ->
                    Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        Box(Modifier.width(9.dp).height((70.0 * d.optInt("asya") / mx).coerceAtLeast(4.0).dp).clip(RoundedCornerShape(3.dp)).background(C.burg))
                        Box(Modifier.width(9.dp).height((70.0 * d.optInt("yasin") / mx).coerceAtLeast(4.0).dp).clip(RoundedCornerShape(3.dp)).background(Color(0xFFA0703E)))
                    }
                }
            }
        }
        Spacer(Modifier.height(20.dp))
    }
}


/** "Ne yedin?" sorusu: ne yedin, kaç para, nerede */
@Composable fun FoodAskDialog(title: String, together: Boolean, onDismiss: () -> Unit, save: (String, Double?, String) -> Unit) {
    var item by remember { mutableStateOf("") }
    var price by remember { mutableStateOf("") }
    var place by remember { mutableStateOf("") }
    val focus = remember { androidx.compose.ui.focus.FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    androidx.compose.material3.AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = C.paper,
        title = { Column { T("Ne yedin?", 24, FontWeight.ExtraBold); T(title + if (together) " · ikinize" else "", 12, FontWeight.SemiBold, C.mute) } },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                androidx.compose.material3.OutlinedTextField(item, { item = it.take(80) }, label = { T("Yemek", 12) }, placeholder = { T("örn. lahmacun, mantı", 14, color = C.mute) },
                    singleLine = true, textStyle = pop(16.sp, FontWeight.Normal, C.ink), modifier = Modifier.fillMaxWidth().focusRequester(focus),
                    keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(capitalization = androidx.compose.ui.text.input.KeyboardCapitalization.Sentences))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    androidx.compose.material3.OutlinedTextField(price, { price = it.filter { c -> c.isDigit() || c == ',' || c == '.' }.take(8) }, label = { T("Fiyat (₺)", 12) },
                        singleLine = true, textStyle = pop(16.sp, FontWeight.Normal, C.ink), modifier = Modifier.width(110.dp),
                        keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Decimal))
                    androidx.compose.material3.OutlinedTextField(place, { place = it.take(80) }, label = { T("Nerede", 12) },
                        singleLine = true, textStyle = pop(16.sp, FontWeight.Normal, C.ink), modifier = Modifier.weight(1f))
                }
                T("Fiyat fişteki Harcama satırına eklenir. Boş bırakabilirsin.", 11, color = C.mute)
            }
        },
        confirmButton = {
            Pill("Kaydet") { save(item.trim(), price.replace(',', '.').toDoubleOrNull(), place.trim()) }
        },
        dismissButton = { androidx.compose.material3.TextButton(onClick = onDismiss) { T("Vazgeç", 14, FontWeight.Bold, C.mute) } },
    )
}


/** Gece yarısından hemen önce adım sayacını okuyup günü kapatır, sonra ertesi geceye kurar */
class MidnightReceiver : android.content.BroadcastReceiver() {
    override fun onReceive(c: Context, i: android.content.Intent?) {
        Store.init(c)
        val pending = goAsync()
        kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.IO).launch {
            runCatching { StepSync.readOnce(c)?.let { StepSync.record(it) }; StepSync.sendPending() }
            StepSync.scheduleMidnight(c)
            pending.finish()
        }
    }
}

/** Telefon açılınca gece alarmını yeniden kur (alarmlar yeniden başlatmada silinir) */
class BootReceiver : android.content.BroadcastReceiver() {
    override fun onReceive(c: Context, i: android.content.Intent?) {
        if (i?.action == android.content.Intent.ACTION_BOOT_COMPLETED) { Store.init(c); StepSync.scheduleMidnight(c) }
    }
}
