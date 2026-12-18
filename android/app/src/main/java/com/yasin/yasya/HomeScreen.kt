package com.yasin.yasya

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

val ISTANBUL: ZoneId = ZoneId.of("Europe/Istanbul")
fun daysTogether() = ChronoUnit.DAYS.between(LocalDate.of(2026, 10, 21), LocalDate.now(ISTANBUL))
fun daysSinceMet() = ChronoUnit.DAYS.between(LocalDate.of(2026, 8, 1), LocalDate.now(ISTANBUL))

@Composable fun PairScreen() {
    var code by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val activity = LocalContext.current as? MainActivity
    Column(Modifier.fillMaxSize().background(C.paper).padding(28.dp), verticalArrangement = Arrangement.Center) {
        T("yasya.", 44, FontWeight.ExtraBold, C.burg)
        T("Yasin ve Asya'nın küçük köşesi", 15, color = C.mute)
        Spacer(Modifier.height(28.dp))
        OutlinedTextField(code, { code = it.uppercase().take(8) }, label = { T("Eşleştirme kodu", 12) }, singleLine = true,
            textStyle = pop(22.sp, FontWeight.Bold), keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
            modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(16.dp))
        Pill(if (busy) "Bağlanıyor…" else "Eşleş", modifier = Modifier.fillMaxWidth()) {
            if (busy || code.length < 4) return@Pill
            busy = true
            scope.launch {
                runCatching { Api.pair(code) }.onSuccess {
                    Store.token = it.getString("token"); Store.me = it.getString("user")
                    Model.paired = true; Sounds.chime()
                    activity?.afterPair(); Model.refresh()
                }.onFailure { Model.error = it.message }
                busy = false
            }
        }
    }
}

val POKES = listOf("durt" to "Dürt", "op" to "Öp", "saril" to "Sarıl", "ozledim" to "Özledim", "aciktim" to "Acıktım", "seviyorum" to "Seni seviyorum")
val STATUSES = listOf(
    Triple("uyuyorum", "Uyuyorum", Icons.Outlined.Bedtime), Triple("uyandim", "Uyandım", Icons.Outlined.WbSunny),
    Triple("okula_gidiyorum", "Okula gidiyorum", Icons.Outlined.MenuBook), Triple("okuldan_donuyorum", "Okuldan dönüyorum", Icons.Outlined.DirectionsWalk), Triple("eve_geldim", "Eve/yurda geldim", Icons.Outlined.Home),
    Triple("yemek", "Yemek yiyeceğim", Icons.Outlined.Restaurant), Triple("film", "Film izliyorum", Icons.Outlined.Movie),
    Triple("diger", "Diğer", Icons.Outlined.Edit),
)

@Composable fun HomeScreen(go: (Route) -> Unit) {
    val s = Model.summary
    val me = Model.me; val partner = Model.partner
    var other by remember { mutableStateOf(false) }
    var sent by remember { mutableStateOf<String?>(null) }   // son basılan dürtme, kısa süre yeşil kalır
    LaunchedEffect(sent) { if (sent != null) { kotlinx.coroutines.delay(2500); sent = null } }
    var otherText by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp)) {
        // başlık
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            T("yasya", 24, FontWeight.ExtraBold); T(".", 24, FontWeight.ExtraBold, C.burg)
            Spacer(Modifier.weight(1f))
            Row(Modifier.height(36.dp).clip(RoundedCornerShape(50)).background(C.kraft).tap("misir") { go(Route.Pet) }.padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Pets, null, Modifier.size(16.dp), tint = C.ink); Spacer(Modifier.width(4.dp)); T(s?.o("pet")?.str("name") ?: "Rıfkıcan", 13, FontWeight.Bold, maxLines = 1)
            }
            Spacer(Modifier.width(6.dp)); CircleButton(Icons.Outlined.Checkroom, size = 36.dp) { go(Route.Gardrop) }
            Spacer(Modifier.width(6.dp)); CircleButton(Icons.Outlined.PhotoLibrary, size = 36.dp) { go(Route.Anilar) }
            Spacer(Modifier.width(6.dp)); CircleButton(Icons.Outlined.CalendarMonth, size = 36.dp) { go(Route.Ajanda) }
            Spacer(Modifier.width(6.dp)); CircleButton(Icons.Outlined.PhotoCamera, size = 36.dp) { go(Route.Foto) }
        }
        // gün sayacı + polaroid
        Row(Modifier.fillMaxWidth().padding(top = 14.dp), verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                T(daysTogether().toString(), 96, FontWeight.ExtraBold, C.burg)
                T("gündür sevgiliyiz", 22, FontWeight.ExtraBold)
                T("tanışalı ${daysSinceMet()} gün oldu", 13, color = C.mute)
            }
            PartnerPhotoStack(s?.o("photos"), partner) { go(Route.Foto) }
        }
        // kanepe
        Box(Modifier.padding(top = 16.dp).fillMaxWidth().height(206.dp).clip(RoundedCornerShape(26.dp)).background(C.sage)) {
            // salon: arka plan, koltuk ve hareketli kediler (sunucudan)
            HomeScene(Modifier.fillMaxSize())
            // aradaki mesafe (iOS'taki gibi kesik çizgili kavis + etiket)
            val dist = s?.o("location")?.o("distance")
            androidx.compose.foundation.Canvas(Modifier.align(Alignment.TopCenter).padding(top = 40.dp).fillMaxWidth(0.42f).height(34.dp)) {
                val p = androidx.compose.ui.graphics.Path().apply { moveTo(0f, 0f); quadraticBezierTo(size.width / 2, size.height * 1.6f, size.width, 0f) }
                drawPath(p, C.ink, style = androidx.compose.ui.graphics.drawscope.Stroke(width = 2.dp.toPx(),
                    pathEffect = androidx.compose.ui.graphics.PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 5.dp.toPx()))))
            }
            val km = dist?.dbl("km")
            val label = when {
                dist?.optBoolean("hidden") == true -> "gizli"
                dist?.optBoolean("together") == true -> "yan yana"
                km == null -> null
                km < 10 -> String.format(java.util.Locale("tr", "TR"), "%.1f km", km)
                else -> "${km.toInt()} km"
            }
            if (label != null) {
                T(label, 12, FontWeight.Bold, C.ink, Modifier.align(Alignment.TopCenter).padding(top = 58.dp).rotate(-3f)
                    .clip(RoundedCornerShape(8.dp)).background(Color.White).border(1.5.dp, C.ink, RoundedCornerShape(8.dp))
                    .padding(horizontal = 10.dp, vertical = 3.dp), maxLines = 1)
            }
            val ps = s?.o("status")?.o("partner")
            if (ps != null && ps.optBoolean("fresh")) {
                T(statusLine(ps), 12, FontWeight.Bold, Color.White, Modifier.align(Alignment.TopCenter).padding(top = 10.dp)
                    .clip(RoundedCornerShape(50)).background(C.ink).padding(horizontal = 12.dp, vertical = 5.dp), maxLines = 1)
            }
            Row(Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)) {
                listOf("asya", "yasin").forEachIndexed { i, u ->
                    if (i == 1) Spacer(Modifier.weight(1f))
                    Column(horizontalAlignment = if (i == 0) Alignment.Start else Alignment.End, verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        BatteryChip(s?.o("battery")?.o(u))
                        T("${nameOf(u)} · " + (s?.o("cats")?.o(u)?.o("weights")?.o("film")?.str("label") ?: ""), 11, FontWeight.Bold, C.ink,
                            Modifier.clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.85f)).padding(horizontal = 8.dp, vertical = 2.dp), maxLines = 1)
                    }
                }
            }
        }
        // dürtme
        Row(Modifier.padding(top = 20.dp, bottom = 10.dp), verticalAlignment = Alignment.Bottom) {
            T("${dativeOf(partner)} gönder", 20, FontWeight.ExtraBold); Spacer(Modifier.weight(1f))
            s?.o("poke")?.o("lastIn")?.str("text")?.let { T(it, 11, FontWeight.Bold, C.burg, maxLines = 1) }
        }
        POKES.chunked(3).forEachIndexed { r, row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEachIndexed { c, (k, title) ->
                    OutlinePill(title, selected = k == (sent ?: "durt"), modifier = Modifier.weight(1f).rotate(listOf(-2f, 1.5f, -1f, 1.5f, -1.5f, 2f)[r * 3 + c])) {
                        sent = k; Sounds.pop(); Tracker.tap("dürt.$k")
                        Model.run(sound = false, done = "${dativeOf(partner)} gönderildi: $title") { Api.poke(k) }
                    }
                }
            }
        }
        // haber ver
        Row(Modifier.padding(top = 10.dp, bottom = 10.dp), verticalAlignment = Alignment.Bottom) {
            T("Haber ver", 20, FontWeight.ExtraBold); Spacer(Modifier.weight(1f)); T("${dativeOf(partner)} semtinle gider", 11, color = C.mute)
        }
        val mine = s?.o("status")?.o("me")?.str("kind")
        STATUSES.chunked(4).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { (k, title, icon) ->
                    val on = k == mine
                    Column(Modifier.weight(1f).height(82.dp).clip(RoundedCornerShape(16.dp)).background(if (on) C.pink.copy(alpha = 0.5f) else Color.White)
                        .border(BorderStroke(2.dp, if (on) C.burg else C.line), RoundedCornerShape(16.dp))
                        .tap("haber.$k") { if (k == "diger") other = true else sendStatus(k, null) }.padding(6.dp),
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                        Icon(icon, null, tint = C.ink, modifier = Modifier.size(22.dp))
                        T(title, 11, FontWeight.SemiBold, maxLines = 2)
                    }
                }
                repeat(4 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        Spacer(Modifier.height(24.dp))
    }
    if (other) AlertDialog(onDismissRequest = { other = false },
        title = { T("Ne yapıyorsun?", 18, FontWeight.Bold) },
        text = { OutlinedTextField(otherText, { otherText = it.take(80) }, placeholder = { T("Kütüphanedeyim…", 13, color = C.mute) }) },
        confirmButton = { TextButton({ sendStatus("diger", otherText); otherText = ""; other = false }) { T("Gönder", 14, FontWeight.Bold, C.burg) } },
        dismissButton = { TextButton({ other = false }) { T("Vazgeç", 14) } })
}

fun sendStatus(kind: String, text: String?) {
    val l = LocationSync.last
    Model.run(done = "${dativeOf(Model.partner)} haber verildi") { Api.status(kind, text, l?.latitude, l?.longitude) }
}

fun statusLine(st: org.json.JSONObject): String {
    val n = nameOf(st.str("user"))
    val verb = mapOf("uyuyorum" to "uyuyor", "uyandim" to "uyandı", "okula_gidiyorum" to "okula gidiyor", "okuldan_donuyorum" to "okuldan dönüyor", "eve_geldim" to "eve/yurda vardı",
        "yemek" to "yemek yiyecek", "film" to "film izliyor")[st.str("kind")]
    val d = st.str("district")?.let { " · $it" } ?: ""
    return if (verb == null) "$n: ${st.str("text") ?: ""}$d" else "$n $verb$d"
}


/**
 * Sağ üstteki polaroid: karşı tarafın bugün attığı fotoğraflar üst üste (en yenisi üstte).
 * Daha atmadıysa ilk buluşma fotoğrafı; attı ama sen atmadıysan kilitli polaroid.
 */
@Composable fun PartnerPhotoStack(photos: org.json.JSONObject?, partner: String, open: () -> Unit) {
    val mine = photos?.a("all")?.objs().orEmpty().filter { it.optString("user") == partner }
    val open1 = mine.filter { !it.optBoolean("locked") }
    val locked = mine.isNotEmpty() && open1.isEmpty()
    val stack = open1.takeLast(3)
    Box(Modifier.width(150.dp).height(176.dp).tap("ana.foto") { open() }, contentAlignment = Alignment.TopCenter) {
        val tilts = listOf(-7f, 9f, 4f)
        // alttakiler (eskiler) hafif kaymış
        stack.dropLast(1).forEachIndexed { i, p ->
            Column(Modifier.offset(x = (if (i == 0) -10 else 10).dp, y = 4.dp).rotate(tilts[i]).width(130.dp).background(Color.White).border(1.dp, C.line).padding(7.dp)) {
                AsyncImage(Api.image(p.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxWidth().height(130.dp).background(C.kraft))
                Spacer(Modifier.height(20.dp))
            }
        }
        val top = stack.lastOrNull()
        Column(Modifier.rotate(4f).width(130.dp).background(Color.White).border(1.dp, C.line).padding(7.dp)) {
            Box(Modifier.fillMaxWidth().height(130.dp).background(C.kraft), contentAlignment = Alignment.Center) {
                when {
                    top != null -> AsyncImage(Api.image(top.str("url")), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    locked -> Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(Icons.Filled.Lock, null, tint = C.mute)
                        T("Sen de at,\naçılsın", 11, FontWeight.Bold, C.mute, align = androidx.compose.ui.text.style.TextAlign.Center)
                    }
                    else -> AsyncImage(Api.image("/cover.jpg"), null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                }
                top?.a("reactions")?.objs()?.mapNotNull { it.str("e") }?.takeLast(3)?.takeIf { it.isNotEmpty() }?.let {
                    T(it.joinToString(""), 12, modifier = Modifier.align(Alignment.BottomEnd).padding(4.dp).clip(RoundedCornerShape(50)).background(Color.White).padding(horizontal = 5.dp))
                }
            }
            val label = when {
                top != null -> top.str("caption")?.takeIf { it.isNotBlank() } ?: "${nameOf(partner)} · ${timeOf(top.optString("at"))}"
                locked -> "${nameOf(partner)} attı"
                else -> "21 Ekim"
            }
            T(label, 12, FontWeight.SemiBold, maxLines = 1, modifier = Modifier.align(Alignment.CenterHorizontally).padding(top = 4.dp))
        }
        if (open1.size > 1) T("${open1.size} an", 11, FontWeight.ExtraBold, Color.White,
            Modifier.align(Alignment.TopEnd).offset(x = 2.dp, y = (-4).dp).clip(RoundedCornerShape(50)).background(C.burg).padding(horizontal = 8.dp, vertical = 2.dp))
    }
}
