package com.yasin.yasya

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.action.Action
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.*
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextAlign
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

// iPhone'daki widget setinin Android (Glance) karşılığı. Hepsi son özeti (Store.lastSummary) kullanır.

// ---------------------------------------------------------------- yardımcılar

private object W {
    val ink = Color(0xFF2E2420); val paper = Color(0xFFF6F3EA); val leaf = Color(0xFF4F7A4A); val darkLeaf = Color(0xFF2F4A2C)
    val burg = Color(0xFF8E2B45); val brown = Color(0xFF6B4226); val kraft = Color(0xFFE9DCC6); val mute = Color(0xFF6B5D52)
    val sage = Color(0xFFE7EEDC); val pink = Color(0xFFF2C9D3); val night = Color(0xFF2A2E40); val yellow = Color(0xFFF2C94C)
}
private fun cp(c: Color) = ColorProvider(c)
@Composable private fun Tx(t: String, size: TextUnit, color: Color = W.ink, bold: Boolean = true, maxLines: Int = 1, modifier: GlanceModifier = GlanceModifier, center: Boolean = false) =
    Text(t, modifier, style = TextStyle(fontSize = size, fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal, color = cp(color), textAlign = if (center) TextAlign.Center else TextAlign.Start), maxLines = maxLines)

private fun summaryOf(c: Context): JSONObject? { Store.init(c); return Store.lastSummary?.let { runCatching { JSONObject(it) }.getOrNull() } }
private fun open(c: Context, host: String): Action = actionStartActivity(Intent(Intent.ACTION_VIEW, Uri.parse("yasya://$host")).setPackage(c.packageName))
private fun noYear(s: String?) = (s ?: "").replace(Regex("\\s*\\(\\d{4}\\)$"), "")

/** Kedi resmi: bellek → disk → sunucu (SVG'den çizilir) */
private suspend fun cat(c: Context, key: String, w: Int = 220): Bitmap? = withContext(Dispatchers.IO) {
    val path = if (key == "pet") "/pet.svg" else key.split("-").let { "/cats/${it[0]}/${it.getOrElse(1) { "film" }}.svg" }
    val f = File(c.cacheDir, "w-" + key + ".png")
    CatCache.mem[path]?.let { return@withContext Bitmap.createScaledBitmap(it, w, (w * it.height / it.width.toFloat()).toInt(), true) }
    if (f.exists() && System.currentTimeMillis() - f.lastModified() < 30 * 60_000) BitmapFactory.decodeFile(f.path)?.let { return@withContext it }
    runCatching { CatCache.load(path, w) }.getOrNull()?.also { b -> runCatching { f.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) } } }
        ?: BitmapFactory.decodeFile(f.path)
}
/** Uzak resim (afiş/fotoğraf): disk önbellekli, küçültülmüş */
private suspend fun remote(c: Context, url: String?, maxW: Int = 180, cache: Boolean = true): Bitmap? = withContext(Dispatchers.IO) {
    if (url.isNullOrBlank()) return@withContext null
    val f = File(c.cacheDir, "r-" + url.hashCode().toString(16) + ".jpg")
    if (cache && f.exists()) BitmapFactory.decodeFile(f.path)?.let { return@withContext it }
    runCatching {
        val con = URL(url).openConnection() as HttpURLConnection
        con.connectTimeout = 6000; con.readTimeout = 8000
        val bytes = con.inputStream.use { it.readBytes() }; con.disconnect()
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o)
        var s = 1; while (o.outWidth / (s * 2) >= maxW) s *= 2
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = s })
    }.getOrNull()?.also { b -> if (cache) runCatching { f.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 85, it) } } }
}
@Composable private fun Pic(b: Bitmap?, w: Dp, h: Dp, placeholder: Color = W.kraft, radius: Dp = 4.dp) {
    if (b != null) Image(ImageProvider(b), null, GlanceModifier.size(w, h).cornerRadius(radius), contentScale = ContentScale.Crop)
    else Box(GlanceModifier.size(w, h).background(placeholder).cornerRadius(radius)) {}
}
@Composable private fun CatPic(b: Bitmap?, h: Dp) {
    if (b != null) Image(ImageProvider(b), null, GlanceModifier.height(h).width(h), contentScale = ContentScale.Fit)
    else Spacer(GlanceModifier.size(h))
}
@Composable private fun Pill(t: String, bg: Color, fg: Color, action: Action, modifier: GlanceModifier = GlanceModifier, h: Dp = 30.dp, size: TextUnit = 11.sp) =
    Box(modifier.height(h).cornerRadius(h / 2).background(bg).clickable(action), contentAlignment = Alignment.Center) { Tx(t, size, fg, center = true) }
@Composable private fun NotPaired() = Box(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(22.dp), contentAlignment = Alignment.Center) {
    Tx("Yasya'yı açıp eşleş", 12.sp, W.mute, bold = false, center = true)
}
/** Haber ver simgeleri (iPhone'daki SF Symbols karşılığı, res/drawable/ic_st_*) */
private val ST_ICON = mapOf("uyuyorum" to R.drawable.ic_st_uyuyorum, "uyandim" to R.drawable.ic_st_uyandim, "okula_gidiyorum" to R.drawable.ic_st_okula_gidiyorum,
    "okuldan_donuyorum" to R.drawable.ic_st_okuldan_donuyorum, "eve_geldim" to R.drawable.ic_st_eve_geldim, "yemek" to R.drawable.ic_st_yemek, "film" to R.drawable.ic_st_film)
private val ST_TITLE = mapOf("uyuyorum" to "Uyuyorum", "uyandim" to "Uyandım", "okula_gidiyorum" to "Okula gidiyorum", "okuldan_donuyorum" to "Okuldan dönüyorum",
    "eve_geldim" to "Eve/yurda geldim", "yemek" to "Yemek yiyeceğim", "film" to "Film izliyorum")
@Composable private fun Ico(res: Int, size: Dp, tint: Color = W.ink) =
    Image(ImageProvider(res), null, GlanceModifier.size(size), colorFilter = ColorFilter.tint(cp(tint)))
@Composable private fun IconCircle(res: Int, bg: Color, action: Action, size: Dp = 26.dp) =
    Box(GlanceModifier.size(size).cornerRadius(size / 2).background(bg).clickable(action), contentAlignment = Alignment.Center) { Ico(res, size * 0.55f) }
@Composable private fun WBar(v: Float, c: Color, track: Color, h: Dp = 6.dp) =
    LinearProgressIndicator(v.coerceIn(0f, 1f), GlanceModifier.fillMaxWidth().height(h).cornerRadius(h / 2), color = cp(c), backgroundColor = cp(track))
private fun agoText(m: Int) = if (m < 1) "şimdi" else if (m < 60) "$m dk" else if (m < 1440) "${m / 60} sa" else "${m / 1440} gün"
private fun trNum(n: Int) = String.format(TR, "%,d", n)
private fun statusOf(ps: JSONObject?) = if (ps != null && ps.optBoolean("fresh")) statusLine(ps) else null
private fun weightLabel(s: JSONObject?, u: String, k: String) = s?.o("cats")?.o(u)?.o("weights")?.o(k)?.str("label") ?: ""

// Eylemler (widget'tan uygulamayı açmadan)
class PokeAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Store.init(context); val k = parameters[KIND] ?: return
        runCatching { Api.poke(k); Sounds.pop(); Tracker.widget("dürt.$k") }; runCatching { Api.summary() }; updateAllWidgets(context)
    }
    companion object { val KIND = ActionParameters.Key<String>("kind") }
}
class StatusAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Store.init(context); val k = parameters[KIND] ?: return; val l = LocationSync.last
        runCatching { Api.status(k, null, l?.latitude, l?.longitude); Sounds.tap(); Tracker.widget("haber.$k") }; runCatching { Api.summary() }; updateAllWidgets(context)
    }
    companion object { val KIND = ActionParameters.Key<String>("kind") }
}
class PetAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Store.init(context); val k = parameters[KIND] ?: return
        runCatching { Api.pet(k); Sounds.tap() }; runCatching { Api.summary() }; updateAllWidgets(context)
    }
    companion object { val KIND = ActionParameters.Key<String>("kind") }
}
class FoodAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Store.init(context); val k = parameters[KIND] ?: return
        runCatching { Api.food(k, false); Sounds.tap(); Tracker.widget("yemek.$k") }; runCatching { Api.summary() }; updateAllWidgets(context)
    }
    companion object { val KIND = ActionParameters.Key<String>("kind") }
}
class RefreshAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Store.init(context); runCatching { Api.summary() }; updateAllWidgets(context)
    }
}
private fun poke(k: String) = actionRunCallback<PokeAction>(actionParametersOf(PokeAction.KIND to k))
private fun status(k: String) = actionRunCallback<StatusAction>(actionParametersOf(StatusAction.KIND to k))
private fun pet(k: String) = actionRunCallback<PetAction>(actionParametersOf(PetAction.KIND to k))
private fun food(k: String) = actionRunCallback<FoodAction>(actionParametersOf(FoodAction.KIND to k))

// ---------------------------------------------------------------- 1 · Büyük
class BigWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context); val me = Store.me ?: "asya"; val pa = Store.partner
        val photos = s?.o("photos")
        fun shot(u: String) = photos?.o(u)?.takeIf { !it.optBoolean("locked") && it.str("url") != null }
        val myPhoto = remote(context, Api.image(shot(me)?.str("url")), 160, cache = false)
        val theirPhoto = remote(context, Api.image(shot(pa)?.str("url")), 160, cache = false)
        val leader = s?.o("steps")?.str("leader") ?: me
        val stepCat = cat(context, "$leader-steps", 150); val petImg = cat(context, "pet", 170)
        val film = s?.o("films")?.o("today"); val poster = remote(context, film?.str("poster_url"), 120)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            Column(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(24.dp).padding(10.dp)) {
                // durum satırı: karşı tarafın haberi + simgeli haber ver düğmeleri (iPhone'daki gibi)
                val mineK = s.o("status")?.o("me")?.takeIf { it.optBoolean("fresh") }?.str("kind")
                Row(GlanceModifier.fillMaxWidth().height(30.dp), verticalAlignment = Alignment.CenterVertically) {
                    val ps = s.o("status")?.o("partner")?.takeIf { it.optBoolean("fresh") }
                    Row(GlanceModifier.defaultWeight().clickable(open(context, "ana")), verticalAlignment = Alignment.CenterVertically) {
                        ST_ICON[ps?.str("kind")]?.let { Ico(it, 13.dp, W.burg); Spacer(GlanceModifier.width(4.dp)) }
                        Tx(statusOf(ps) ?: "${daysTogether()} gündür birlikte", 12.sp)
                    }
                    Row {
                        listOf("uyuyorum", "uyandim", "okula_gidiyorum", "okuldan_donuyorum", "eve_geldim", "yemek").forEach { k ->
                            Box(GlanceModifier.padding(start = 3.dp)) { IconCircle(ST_ICON.getValue(k), if (k == mineK) Color(0xFFF4DDE3) else W.kraft, status(k), 25.dp) }
                        }
                    }
                }
                Spacer(GlanceModifier.height(6.dp))
                // günün fotoğrafı
                Row(GlanceModifier.fillMaxWidth().height(70.dp).background(W.kraft).cornerRadius(16.dp).padding(horizontal = 10.dp).clickable(open(context, "foto")), verticalAlignment = Alignment.CenterVertically) {
                    Column(GlanceModifier.background(Color.White).padding(start = 4.dp, end = 4.dp, top = 4.dp)) { Pic(myPhoto, 46.dp, 40.dp, W.paper, 0.dp); Tx(nameOf(me).uppercase(TR), 8.sp, C.of(me)) }
                    Spacer(GlanceModifier.width(4.dp))
                    Column(GlanceModifier.background(Color.White).padding(start = 4.dp, end = 4.dp, top = 4.dp)) { Pic(theirPhoto, 46.dp, 40.dp, W.paper, 0.dp); Tx(nameOf(pa).uppercase(TR), 8.sp, C.of(pa)) }
                    Spacer(GlanceModifier.width(8.dp))
                    Column(GlanceModifier.defaultWeight()) {
                        Tx("GÜNÜN FOTOĞRAFI", 9.sp, W.brown)
                        val mineP = photos?.o(me) != null; val theirP = photos?.o(pa) != null
                        Tx(when { mineP && theirP -> "Bugünün kolajı tamam"; theirP -> "${nameOf(pa)} attı, sıra sende"; mineP -> "Seninki hazır, ${nameOf(pa)} bekleniyor"; else -> "Bugün henüz fotoğraf yok" }, 12.sp, maxLines = 2)
                    }
                    Box(GlanceModifier.size(40.dp).cornerRadius(20.dp).background(W.burg), contentAlignment = Alignment.Center) { Ico(R.drawable.ic_st_kamera, 20.dp, Color.White) }
                }
                Spacer(GlanceModifier.height(8.dp))
                Row(GlanceModifier.fillMaxWidth().defaultWeight()) {
                    // adım: çubuklu iki satır, önde olanın kedisi
                    val st = s.o("steps")?.o("today"); val ay = st?.optInt("asya") ?: 0; val ys = st?.optInt("yasin") ?: 0; val mx = maxOf(ay, ys, 1).toFloat()
                    Column(GlanceModifier.defaultWeight().fillMaxHeight().background(W.ink).cornerRadius(16.dp).padding(horizontal = 10.dp, vertical = 8.dp).clickable(open(context, "adim"))) {
                        Tx("ADIM · BUGÜN", 9.sp, Color(0xFFCDBFAE))
                        Spacer(GlanceModifier.height(4.dp))
                        listOf(Triple("Yasin", ys, Color(0xFFE8A75A)), Triple("Asya", ay, Color(0xFFE39AAE))).forEach { (n, v, c) ->
                            Column(GlanceModifier.fillMaxWidth().padding(bottom = 5.dp)) {
                                Row(GlanceModifier.fillMaxWidth().padding(bottom = 3.dp)) { Tx(n, 11.sp, Color.White, modifier = GlanceModifier.defaultWeight()); Tx(trNum(v), 11.sp, Color.White) }
                                WBar(v / mx, c, Color(0xFF4A3B34))
                            }
                        }
                        Spacer(GlanceModifier.defaultWeight())
                        Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.Bottom) {
                            val lead = if (ay == ys) (if (ay == 0) "Henüz kimse yürümedi" else "Berabere") else "${if (ay > ys) "Asya" else "Yasin"} ${trNum(kotlin.math.abs(ay - ys))} adım önde"
                            Tx(lead, 10.sp, Color(0xFFCDBFAE), bold = false, modifier = GlanceModifier.defaultWeight(), maxLines = 2); CatPic(stepCat, 40.dp)
                        }
                    }
                    Spacer(GlanceModifier.width(8.dp))
                    // yemek: kişi başı noktalar, iki hızlı düğme
                    Column(GlanceModifier.defaultWeight().fillMaxHeight().background(Color.White).cornerRadius(16.dp).padding(horizontal = 10.dp, vertical = 8.dp)) {
                        Tx("YEMEK · BUGÜN", 9.sp, W.brown)
                        val f = s.o("food")?.o("today")
                        fun n(u: String) = f?.optJSONArray(u)?.let { a -> (0 until a.length()).sumOf { a.optJSONObject(it)?.optInt("n") ?: 0 } } ?: 0
                        Spacer(GlanceModifier.height(4.dp))
                        listOf("asya" to W.burg, "yasin" to W.leaf).forEach { (u, c) ->
                            Row(GlanceModifier.fillMaxWidth().padding(bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                Tx(nameOf(u), 12.sp, modifier = GlanceModifier.defaultWeight())
                                val k = n(u).coerceAtMost(6)
                                if (k == 0) Tx("—", 11.sp, W.mute, bold = false)
                                repeat(k) { Box(GlanceModifier.padding(start = 3.dp)) { Box(GlanceModifier.size(9.dp).cornerRadius(5.dp).background(c)) {} } }
                            }
                        }
                        Spacer(GlanceModifier.defaultWeight())
                        Row(GlanceModifier.fillMaxWidth()) {
                            Pill("+ Ev", W.kraft, W.ink, food("ev"), GlanceModifier.defaultWeight(), 26.dp, 10.sp); Spacer(GlanceModifier.width(5.dp))
                            Pill("+ Sipariş", W.leaf, Color.White, food("siparis"), GlanceModifier.defaultWeight(), 26.dp, 10.sp)
                        }
                    }
                }
                Spacer(GlanceModifier.height(8.dp))
                Row(GlanceModifier.fillMaxWidth().defaultWeight()) {
                    // yavru: tokluk ve mutluluk çubukları
                    val p = s.o("pet")
                    Column(GlanceModifier.defaultWeight().fillMaxHeight().background(W.sage).cornerRadius(16.dp).padding(horizontal = 10.dp, vertical = 8.dp).clickable(open(context, "misir"))) {
                        Tx("${(p?.str("name") ?: "Rıfkıcan").uppercase(TR)}${if ((p?.optInt("hunger") ?: 100) < 30) " · ACIKTI" else ""}", 9.sp, W.darkLeaf)
                        Row(GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            CatPic(petImg, 50.dp); Spacer(GlanceModifier.width(6.dp))
                            Column(GlanceModifier.defaultWeight()) {
                                Tx("Tokluk", 9.sp, W.darkLeaf); WBar((p?.optInt("hunger") ?: 50) / 100f, W.burg, Color.White)
                                Spacer(GlanceModifier.height(4.dp))
                                Tx("Mutluluk", 9.sp, W.darkLeaf); WBar((p?.optInt("happiness") ?: 50) / 100f, W.leaf, Color.White)
                            }
                        }
                        Spacer(GlanceModifier.defaultWeight())
                        Row(GlanceModifier.fillMaxWidth()) { Spacer(GlanceModifier.defaultWeight()); Pill("Mama ver", W.burg, Color.White, pet("feed"), GlanceModifier.width(76.dp), 26.dp, 10.sp) }
                    }
                    Spacer(GlanceModifier.width(8.dp))
                    // günün filmi
                    Column(GlanceModifier.defaultWeight().fillMaxHeight().background(W.burg).cornerRadius(16.dp).padding(horizontal = 10.dp, vertical = 8.dp).clickable(open(context, "film"))) {
                        Tx("GÜNÜN FİLMİ", 9.sp, W.pink)
                        Spacer(GlanceModifier.height(4.dp))
                        Row(GlanceModifier.fillMaxWidth()) {
                            Box(GlanceModifier.background(W.paper).cornerRadius(5.dp).padding(2.dp)) { Pic(poster, 40.dp, 60.dp, W.ink, 4.dp) }
                            Spacer(GlanceModifier.width(8.dp))
                            Column(GlanceModifier.defaultWeight()) {
                                Tx(noYear(film?.str("name") ?: film?.str("title")).ifEmpty { "Havuz boş" }, 12.sp, Color.White, maxLines = 2)
                                Tx(listOfNotNull(film?.int("year")?.toString(), film?.int("runtime")?.let { "$it dk" }).joinToString(" · "), 10.sp, W.pink, bold = false)
                                film?.optJSONArray("reasons")?.optString(0)?.takeIf { it.isNotBlank() }?.let { Tx(it, 10.sp, Color.White, bold = false, maxLines = 2) }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 2 · Haber ver
class StatusWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            val mine = s.o("status")?.o("me")?.takeIf { it.optBoolean("fresh") }?.str("kind")
            val ps = s.o("status")?.o("partner")?.takeIf { it.optBoolean("fresh") }
            Row(GlanceModifier.fillMaxSize().background(W.kraft).cornerRadius(22.dp).padding(12.dp)) {
                Column(GlanceModifier.width(108.dp).fillMaxHeight().background(W.paper).cornerRadius(16.dp).padding(10.dp).clickable(open(context, "ana"))) {
                    Tx("${nameOf(Store.partner).uppercase(TR)} ŞU AN", 9.sp, W.burg)
                    if (ps != null) {
                        Spacer(GlanceModifier.height(4.dp)); ST_ICON[ps.str("kind")]?.let { Ico(it, 18.dp, W.burg) }
                        Tx(if (ps.str("kind") == "diger") ps.str("text") ?: "" else (ST_TITLE[ps.str("kind")] ?: ""), 12.sp, maxLines = 3)
                        Tx(listOfNotNull(ps.str("district"), ps.int("agoMin")?.let { agoText(it) }).joinToString(" · "), 9.sp, W.mute, bold = false, maxLines = 1)
                    } else Tx("Henüz haber yok", 12.sp, W.mute)
                }
                Spacer(GlanceModifier.width(8.dp))
                Column(GlanceModifier.defaultWeight().fillMaxHeight()) {
                    listOf(listOf("uyuyorum", "uyandim", "okula_gidiyorum", "okuldan_donuyorum"), listOf("eve_geldim", "yemek", "film", "")).forEachIndexed { r, row ->
                        if (r > 0) Spacer(GlanceModifier.height(5.dp))
                        Row(GlanceModifier.fillMaxWidth().defaultWeight()) {
                            row.forEachIndexed { i, k ->
                                if (i > 0) Spacer(GlanceModifier.width(5.dp))
                                if (k.isEmpty()) Box(GlanceModifier.defaultWeight().fillMaxHeight().background(W.burg).cornerRadius(12.dp).clickable(actionRunCallback<PokeAction>(actionParametersOf(PokeAction.KIND to "durt"))),
                                    contentAlignment = Alignment.Center) { Tx("Dürt", 11.sp, Color.White, center = true) }
                                else Column(GlanceModifier.defaultWeight().fillMaxHeight().background(if (k == mine) Color(0xFFF4DDE3) else Color.White).cornerRadius(12.dp).clickable(status(k)),
                                    horizontalAlignment = Alignment.CenterHorizontally, verticalAlignment = Alignment.CenterVertically) {
                                    Ico(ST_ICON.getValue(k), 16.dp)
                                    Tx(ST_TITLE.getValue(k).replace(" gidiyorum", "").replace(" dönüyorum", " dönüş").replace(" yiyeceğim", "").replace(" izliyorum", "").replace("Eve/yurda geldim", "Geldim"), 8.sp, center = true, maxLines = 2)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 3 · Sayaç (küçük)
class CounterWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            Column(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(22.dp).padding(12.dp).clickable(open(context, "ana")),
                verticalAlignment = Alignment.CenterVertically, horizontalAlignment = Alignment.CenterHorizontally) {
                Tx("${daysTogether()}", 46.sp, W.burg, center = true)
                Tx("gündür sevgiliyiz", 12.sp, center = true)
                Tx("tanışalı ${daysSinceMet()} gün", 10.sp, W.mute, bold = false, center = true)
            }
        }
    }
}

// ---------------------------------------------------------------- 4 · Geri dürt (küçük)
class PokeSmallWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context); val pa = Store.partner
        val img = cat(context, "$pa-film", 160)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            val last = s.o("poke")?.o("lastIn")
            Column(GlanceModifier.fillMaxSize().background(Color.White).cornerRadius(22.dp).padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                CatPic(img, 58.dp)
                Tx(last?.str("text") ?: "${dativeOf(pa)} bir şey gönder", 11.sp, maxLines = 2, center = true)
                Spacer(GlanceModifier.defaultWeight())
                Pill(if (last != null) "Geri dürt" else "Dürt", W.leaf, Color.White, poke(if (last?.str("kind") == "ozledim") "ozledim" else "durt"), GlanceModifier.fillMaxWidth(), 30.dp)
            }
        }
    }
}

// ---------------------------------------------------------------- 5 · Dürt, öp, sarıl (orta)
class YasyaWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            Column(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(22.dp).padding(10.dp)) {
                Row(GlanceModifier.fillMaxWidth()) {
                    Tx("${dativeOf(Store.partner)} gönder", 12.sp, modifier = GlanceModifier.defaultWeight())
                    s.o("poke")?.o("lastIn")?.str("text")?.let { Tx(it, 10.sp, W.burg) }
                }
                Spacer(GlanceModifier.height(8.dp))
                listOf(listOf("durt" to "Dürt", "op" to "Öp", "saril" to "Sarıl"), listOf("ozledim" to "Özledim", "aciktim" to "Acıktım", "seviyorum" to "Seviyorum")).forEach { row ->
                    Row(GlanceModifier.fillMaxWidth().padding(bottom = 8.dp)) {
                        row.forEachIndexed { i, (k, t) ->
                            if (i > 0) Spacer(GlanceModifier.width(8.dp))
                            Box(GlanceModifier.defaultWeight().height(38.dp).cornerRadius(19.dp).background(W.ink).padding(1.5.dp)) {
                                Pill(t, if (k == "durt") W.leaf else Color.White, if (k == "durt") Color.White else W.ink, poke(k), GlanceModifier.fillMaxWidth(), 35.dp, 12.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 6 · Bu akşam ne izlesek (orta)
class TonightWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context); val f = s?.o("films")?.o("tonight")
        val poster = remote(context, f?.str("poster_url"), 140)
        provideContent {
            if (f == null) { NotPaired(); return@provideContent }
            Box(GlanceModifier.fillMaxSize().background(W.brown).cornerRadius(22.dp).padding(5.dp)) {
                Column(GlanceModifier.fillMaxSize().background(W.ink).cornerRadius(18.dp).padding(horizontal = 12.dp, vertical = 6.dp).clickable(open(context, "film"))) {
                    Tx("● ".repeat(16), 7.sp, W.yellow)
                    Row(GlanceModifier.defaultWeight(), verticalAlignment = Alignment.CenterVertically) {
                        Pic(poster, 52.dp, 76.dp, W.leaf)
                        Spacer(GlanceModifier.width(12.dp))
                        Column {
                            Tx("Bu akşam", 10.sp, W.kraft, bold = false)
                            Tx(noYear(f.str("name") ?: f.str("title")), 17.sp, Color.White, maxLines = 2)
                            Tx(listOfNotNull(f.int("runtime")?.let { "$it dk" }, f.a("reasons").optString(0, null)).joinToString(" · "), 10.sp, W.kraft, bold = false)
                            Spacer(GlanceModifier.height(4.dp))
                            Pill("Başka öner", W.burg, Color.White, actionRunCallback<RefreshAction>(), GlanceModifier.width(96.dp), 24.dp, 10.sp)
                        }
                    }
                    Tx("● ".repeat(16), 7.sp, W.yellow)
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 7 · Film yarışı (orta)
class RaceWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context); val r = s?.o("films")?.o("race")
        val a = cat(context, "asya-film", 200); val y = cat(context, "yasin-film", 200)
        provideContent {
            if (r == null) { NotPaired(); return@provideContent }
            Row(GlanceModifier.fillMaxSize().background(W.sage).cornerRadius(22.dp).padding(10.dp).clickable(open(context, "film")), verticalAlignment = Alignment.CenterVertically) {
                CatPic(a, 92.dp)
                Column(GlanceModifier.defaultWeight(), horizontalAlignment = Alignment.CenterHorizontally) {
                    Tx("2026 film yarışı", 11.sp, W.darkLeaf, center = true)
                    Tx("${r.o("asya")?.optInt("films") ?: 0}–${r.o("yasin")?.optInt("films") ?: 0}", 32.sp, W.burg, center = true)
                    Tx("${r.o("asya")?.str("label")?.lowercase(TR) ?: ""} · ${r.o("yasin")?.str("label")?.lowercase(TR) ?: ""}", 10.sp, W.mute, bold = false, center = true)
                }
                CatPic(y, 92.dp)
            }
        }
    }
}

// ---------------------------------------------------------------- 8 · O izlemiş (orta, film şeridi)
class CrossoverWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context)
        val list = s?.o("films")?.a("crossover")?.objs()?.take(4) ?: emptyList()
        val posters = list.map { remote(context, it.str("poster_url"), 120) }
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            Column(GlanceModifier.fillMaxSize().background(W.ink).cornerRadius(22.dp).padding(vertical = 6.dp).clickable(open(context, "film"))) {
                Holes()
                Spacer(GlanceModifier.height(4.dp))
                Tx("Senin listende, ${nameOf(Store.partner)} izlemiş", 10.sp, Color.White, modifier = GlanceModifier.padding(horizontal = 10.dp))
                Row(GlanceModifier.fillMaxWidth().defaultWeight().padding(horizontal = 10.dp, vertical = 4.dp)) {
                    if (list.isEmpty()) Tx("Liste boş", 11.sp, W.kraft, bold = false)
                    list.forEachIndexed { i, f ->
                        if (i > 0) Spacer(GlanceModifier.width(6.dp))
                        Column(GlanceModifier.defaultWeight(), horizontalAlignment = Alignment.CenterHorizontally) { Pic(posters[i], 58.dp, 74.dp, listOf(W.yellow, Color(0xFF2F4A7A), W.burg, W.mute)[i % 4]) }
                    }
                    repeat((4 - list.size).coerceAtLeast(0).takeIf { list.isNotEmpty() } ?: 0) { Spacer(GlanceModifier.width(6.dp)); Spacer(GlanceModifier.defaultWeight()) }
                }
                Holes()
            }
        }
    }
}

// ---------------------------------------------------------------- 9 · Ne yedin (orta, tabaklar)
class FoodWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context); val me = Store.me ?: "asya"
        val img = cat(context, "$me-food", 160)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            Row(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(22.dp).padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(GlanceModifier.width(66.dp), horizontalAlignment = Alignment.CenterHorizontally) { CatPic(img, 56.dp); Tx("Ne yedin?", 11.sp, center = true) }
                Column(GlanceModifier.defaultWeight()) {
                    listOf(listOf("ev" to "Evde", "disarida" to "Dışarıda", "siparis" to "Sipariş"), listOf("tatli" to "Tatlı", "atistirmalik" to "Atıştır", "kahve" to "Çay")).forEach { row ->
                        Row(GlanceModifier.fillMaxWidth().padding(bottom = 6.dp)) {
                            row.forEachIndexed { i, (k, t) ->
                                if (i > 0) Spacer(GlanceModifier.width(6.dp))
                                Box(GlanceModifier.defaultWeight().height(54.dp).cornerRadius(27.dp).background(if (k == "siparis") W.leaf else W.kraft).padding(4.dp)) {
                                    Box(GlanceModifier.fillMaxSize().cornerRadius(23.dp).background(Color.White).clickable(food(k)), contentAlignment = Alignment.Center) { Tx(t, 10.sp, center = true) }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 10 · Adım yarışı (küçük)
class StepsWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            val st = s.o("steps")?.o("today")
            Column(GlanceModifier.fillMaxSize().background(W.ink).cornerRadius(22.dp).padding(12.dp).clickable(open(context, "adim"))) {
                Tx("Adım yarışı", 11.sp, Color.White)
                Spacer(GlanceModifier.height(6.dp))
                listOf("yasin" to Color(0xFFE8A75A), "asya" to Color(0xFFE39AAE)).forEach { (u, col) ->
                    Tx("${nameOf(u)} · ${weightLabel(s, u, "steps").lowercase(TR)}", 9.sp, col)
                    Row {
                        String.format(TR, "%,d", st?.optInt(u) ?: 0).forEach { ch ->
                            if (ch == '.') Tx(".", 14.sp, Color.White)
                            else Box(GlanceModifier.size(16.dp, 22.dp).background(Color(0xFF3D312B)).cornerRadius(3.dp), contentAlignment = Alignment.Center) { Tx("$ch", 13.sp, Color.White, center = true) }
                            Spacer(GlanceModifier.width(2.dp))
                        }
                    }
                    Spacer(GlanceModifier.height(6.dp))
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 11 · Yavru (küçük, tamagotchi)
class PetWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val p = summaryOf(context)?.o("pet"); val img = cat(context, "pet", 160)
        provideContent {
            Box(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(22.dp).padding(8.dp), contentAlignment = Alignment.Center) {
                Column(GlanceModifier.fillMaxSize().background(W.burg).cornerRadius(60.dp).padding(10.dp).clickable(open(context, "misir")), horizontalAlignment = Alignment.CenterHorizontally, verticalAlignment = Alignment.CenterVertically) {
                    Box(GlanceModifier.size(78.dp, 64.dp).background(Color(0xFF5E1A2E)).cornerRadius(8.dp).padding(4.dp)) {
                        Box(GlanceModifier.fillMaxSize().background(Color(0xFFC9D8B0)).cornerRadius(5.dp), contentAlignment = Alignment.Center) { CatPic(img, 52.dp) }
                    }
                    Tx(if ((p?.optInt("hunger") ?: 100) < 30) "${p?.str("name") ?: "Rıfkıcan"} acıktı" else (p?.str("mood") ?: p?.str("name") ?: "Rıfkıcan"), 10.sp, Color.White, center = true)
                    Row {
                        listOf("feed" to "M", "play" to "O", "pet" to "S").forEachIndexed { i, (k, t) ->
                            if (i > 0) Spacer(GlanceModifier.width(8.dp))
                            Pill(t, W.paper, W.burg, pet(k), GlanceModifier.width(22.dp), 22.dp, 9.sp)
                        }
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 12 · O şu an (küçük, gece mavisi)
class PartnerWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val s = summaryOf(context); val pa = Store.partner; val img = cat(context, "$pa-film", 170)
        provideContent {
            if (s == null) { NotPaired(); return@provideContent }
            val ps = s.o("status")?.o("partner")
            Column(GlanceModifier.fillMaxSize().background(W.night).cornerRadius(22.dp).padding(10.dp).clickable(open(context, "ana")), horizontalAlignment = Alignment.CenterHorizontally) {
                CatPic(img, 70.dp)
                if (ps != null && ps.optBoolean("fresh")) {
                    Tx(statusLine(ps).substringBefore(" ·"), 12.sp, Color.White, maxLines = 2, center = true)
                    ps.str("district")?.let { Tx(it, 9.sp, Color(0xFFC9CEE0), bold = false, center = true) }
                } else {
                    Tx("${nameOf(pa)} sessiz", 12.sp, Color.White, center = true); Tx("henüz haber yok", 9.sp, Color(0xFFC9CEE0), bold = false, center = true)
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 13 · Son film gecesi (küçük, bilet)
class TicketWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val n = summaryOf(context)?.o("films")?.o("lastNight")
        provideContent {
            Column(GlanceModifier.fillMaxSize().background(Color(0xFFF2DDE2)).cornerRadius(22.dp).padding(12.dp).clickable(open(context, "film"))) {
                if (n == null) { Tx("Henüz birlikte film yok", 12.sp, W.burg, maxLines = 2); return@Column }
                Tx("Son film gecesi", 9.sp, W.burg)
                Tx(noYear(n.str("name")), 15.sp, maxLines = 2)
                Tx(n.str("watched_date")?.let { runCatching { LocalDate.parse(it).format(DateTimeFormatter.ofPattern("d MMMM", TR)) }.getOrNull() } ?: "", 10.sp, W.mute, bold = false)
                Spacer(GlanceModifier.defaultWeight())
                Tx("- ".repeat(20), 8.sp, W.burg)
                Row(GlanceModifier.fillMaxWidth()) {
                    Tx("Asya ★${fmt(n.dbl("asya"))}", 10.sp, W.burg, modifier = GlanceModifier.defaultWeight()); Tx("Yasin ★${fmt(n.dbl("yasin"))}", 10.sp, W.burg)
                }
            }
        }
    }
}

// ---------------------------------------------------------------- 14–15 · Özel gün pulları (küçük)
@Composable private fun Stamp(context: Context, title: String, days: Long, sub: String, color: Color) {
    Box(GlanceModifier.fillMaxSize().background(W.paper).cornerRadius(22.dp).padding(14.dp).clickable(open(context, "ana")), contentAlignment = Alignment.Center) {
        Box(GlanceModifier.fillMaxSize().background(color).cornerRadius(4.dp).padding(4.dp)) {
            Column(GlanceModifier.fillMaxSize().background(Color(0x22FFFFFF)).cornerRadius(2.dp).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Tx(title, 10.sp, Color.White)
                Tx(if (days == 0L) "Bugün!" else "$days gün", 24.sp, Color.White)
                Tx(sub, 10.sp, Color.White, bold = false)
            }
        }
    }
}
class AyDonumuWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val today = LocalDate.now(ISTANBUL)
            var t = today.withDayOfMonth(21); if (t.isBefore(today)) t = t.plusMonths(1)
            val month = ChronoUnit.MONTHS.between(LocalDate.of(2026, 10, 21), t)
            Stamp(context, "$month. ay dönümüne", ChronoUnit.DAYS.between(today, t), t.format(DateTimeFormatter.ofPattern("d MMMM", TR)), W.burg)
        }
    }
}
class TanismaWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent {
            val today = LocalDate.now(ISTANBUL)
            var t = LocalDate.of(today.year, 8, 1); if (t.isBefore(today)) t = t.plusYears(1)
            Stamp(context, "Tanıştığımız güne", ChronoUnit.DAYS.between(today, t), t.format(DateTimeFormatter.ofPattern("d MMMM", TR)), W.leaf)
        }
    }
}

// ---------------------------------------------------------------- alıcılar
class BigWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = BigWidget() }
class StatusWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = StatusWidget() }
class CounterWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = CounterWidget() }
class PokeSmallWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = PokeSmallWidget() }
class YasyaWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = YasyaWidget() }
class TonightWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = TonightWidget() }
class RaceWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = RaceWidget() }
class CrossoverWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = CrossoverWidget() }
class FoodWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = FoodWidget() }
class StepsWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = StepsWidget() }
class PetWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = PetWidget() }
class PartnerWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = PartnerWidget() }
class TicketWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = TicketWidget() }
class AyDonumuWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = AyDonumuWidget() }
class TanismaWidgetReceiver : GlanceAppWidgetReceiver() { override val glanceAppWidget: GlanceAppWidget = TanismaWidget() }

suspend fun updateAllWidgets(c: Context) {
    listOf(BigWidget(), StatusWidget(), CounterWidget(), PokeSmallWidget(), YasyaWidget(), TonightWidget(), RaceWidget(), CrossoverWidget(),
        FoodWidget(), StepsWidget(), PetWidget(), PartnerWidget(), TicketWidget(), AyDonumuWidget(), TanismaWidget())
        .forEach { w -> runCatching { w.updateAll(c) } }
}

/** Eski çağrılar için */
object YasyaWidgets { var appContext: Context? = null }


/** Film şeridinin delikleri: widget genişliğince eşit aralıklı */
@Composable private fun Holes() = Row(GlanceModifier.fillMaxWidth().padding(horizontal = 6.dp)) {
    // Glance bir satırda en fazla 10 öğe çizer: 8'erli iki grup
    repeat(2) {
        Row(GlanceModifier.defaultWeight()) {
            repeat(8) { Box(GlanceModifier.defaultWeight(), contentAlignment = Alignment.Center) { Box(GlanceModifier.size(10.dp, 6.dp).cornerRadius(2.dp).background(W.paper)) {} } }
        }
    }
}
