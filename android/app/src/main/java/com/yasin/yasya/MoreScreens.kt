package com.yasin.yasya

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.YearMonth
import java.time.format.DateTimeFormatter

// ---------------------------------------------------------------- FİLMLER

@Composable fun FilmScreen(go: (Route) -> Unit) {
    val f = Model.summary?.o("films")
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        T("Filmler", 30, FontWeight.ExtraBold, modifier = Modifier.padding(top = 12.dp))
        f?.o("tonight")?.let { t ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(C.ink).border(5.dp, C.brown, RoundedCornerShape(22.dp)).padding(16.dp),
                verticalAlignment = Alignment.CenterVertically) {
                AsyncImage(t.str("poster_url"), null, contentScale = ContentScale.Crop, modifier = Modifier.width(70.dp).height(104.dp).clip(RoundedCornerShape(4.dp)).background(C.brown))
                Spacer(Modifier.width(14.dp))
                Column {
                    T("Bu akşam ne izlesek?", 11, color = C.kraft)
                    T((t.str("name") ?: t.str("title") ?: "").replace(Regex("\\s*\\(\\d{4}\\)$"), ""), 20, FontWeight.ExtraBold, Color.White, maxLines = 2)
                    T(listOfNotNull(t.int("year")?.toString(), t.int("runtime")?.let { "$it dk" }).joinToString(" · "), 12, color = C.kraft)
                    t.a("reasons").optString(0, null)?.let { T(it, 12, FontWeight.SemiBold, C.pink) }
                }
            }
        }
        f?.o("race")?.let { r ->
            Card(bg = C.sage) {
                T("2026 film yarışı", 12, FontWeight.Bold, C.darkLeaf)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CatImage("asya-film", 90.dp); Spacer(Modifier.weight(1f))
                    T("${r.o("asya")?.optInt("films")}–${r.o("yasin")?.optInt("films")}", 36, FontWeight.ExtraBold, C.burg)
                    Spacer(Modifier.weight(1f)); CatImage("yasin-film", 90.dp)
                }
            }
        }
        f?.o("lastNight")?.let { n ->
            Card(bg = C.pink.copy(alpha = 0.4f)) {
                T("Son film gecesi", 11, FontWeight.Bold, C.burg)
                T(n.optString("name"), 18, FontWeight.ExtraBold)
                T("Asya ★${fmt(n.dbl("asya"))} · Yasin ★${fmt(n.dbl("yasin"))}", 13, FontWeight.Bold, C.burg)
            }
        }
        val cross = f?.a("crossover")?.objs() ?: emptyList()
        if (cross.isNotEmpty()) {
            T("Senin listende, ${nameOf(Model.partner)} izlemiş", 15, FontWeight.ExtraBold)
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                cross.forEach { c ->
                    Column(Modifier.width(92.dp)) {
                        AsyncImage(c.str("poster_url"), null, contentScale = ContentScale.Crop, modifier = Modifier.width(92.dp).height(136.dp).clip(RoundedCornerShape(6.dp)).background(C.kraft))
                        T(c.optString("name"), 11, FontWeight.Bold, maxLines = 2)
                    }
                }
            }
        }
        Pill("Film kulübü", bg = C.brown, icon = Icons.Filled.EmojiEvents, modifier = Modifier.fillMaxWidth()) { go(Route.Kulup) }
        Spacer(Modifier.height(20.dp))
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable fun ClubScreen() {
    var club by remember { mutableStateOf<JSONObject?>(null) }
    var hist by remember { mutableStateOf<JSONObject?>(null) }
    var rating by remember { mutableFloatStateOf(0f) }
    var cried by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    var hits by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    val scope = rememberCoroutineScope()
    suspend fun load() { runCatching { club = Api.obj("/club") }; runCatching { hist = Api.obj("/club/history") } }
    LaunchedEffect(Unit) { load() }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        T("Film kulübü", 28, FontWeight.ExtraBold)
        val c = club
        val cur = c?.o("current")
        if (cur != null) {
            Card {
                T("Bu haftanın seçimi · ${nameOf(cur.str("picker"))}", 12, FontWeight.Bold, C.burg)
                T(cur.optString("title"), 20, FontWeight.ExtraBold)
                val mine = cur.o(Model.me)
                if (mine?.optBoolean("rated") == true) T("Puanın: ★${fmt(mine.dbl("rating"))}", 13, FontWeight.Bold, C.leaf)
                if (cur.optBoolean("revealed")) T("Asya ★${fmt(cur.o("asya")?.dbl("rating"))} · Yasin ★${fmt(cur.o("yasin")?.dbl("rating"))}", 13, FontWeight.Bold)
                else T("İkiniz de puanlayınca puanlar açılır", 12, color = C.mute)
                Spacer(Modifier.height(8.dp))
                T("Puan: ${fmt(rating.toDouble())}", 13, FontWeight.SemiBold)
                Slider(rating, { rating = (it * 2).toInt() / 2f }, valueRange = 0f..5f, steps = 9,
                    colors = SliderDefaults.colors(thumbColor = C.burg, activeTrackColor = C.burg))
                Row(verticalAlignment = Alignment.CenterVertically) { Checkbox(cried, { cried = it }); T("Ağladım", 13) }
                Pill("Puanı gönder", modifier = Modifier.fillMaxWidth()) {
                    if (rating < 0.5f) return@Pill
                    scope.launch { runCatching { Api.post("/club/${cur.optInt("id")}/rate", JSONObject().put("rating", rating.toDouble()).put("review", "").put("cried", cried)) }
                        .onFailure { Model.error = it.message }; load() }
                }
            }
        } else if (c != null) {
            Card(bg = C.ink) {
                T(if (c.optBoolean("myTurn")) "Bu hafta seçme sırası sende" else "Bu hafta ${nameOf(c.str("picker"))} seçiyor", 18, FontWeight.ExtraBold, Color.White)
                if (c.optBoolean("myTurn")) {
                    OutlinedTextField(query, { query = it }, placeholder = { T("Film ara", 13, color = C.mute) }, singleLine = true,
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp).background(Color.White, RoundedCornerShape(8.dp)))
                    Pill("Ara", bg = C.burg, modifier = Modifier.padding(top = 8.dp)) {
                        scope.launch { runCatching { hits = Api.arr("/club/search?q=" + java.net.URLEncoder.encode(query, "UTF-8")).objs() } }
                    }
                    hits.take(8).forEach { h ->
                        Row(Modifier.fillMaxWidth().padding(top = 6.dp).clip(RoundedCornerShape(10.dp)).background(Color.White).tap {
                            scope.launch { runCatching { Api.post("/club/pick", JSONObject().put("slug", h.optString("slug"))) }.onFailure { Model.error = it.message }; hits = emptyList(); load() }
                        }.padding(10.dp)) { T(h.optString("name"), 13, FontWeight.Bold) }
                    }
                }
            }
        }
        hist?.let { h ->
            T("Letterboxd geçmişimiz", 18, FontWeight.ExtraBold, modifier = Modifier.padding(top = 8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Stat("${h.optInt("commonCount")}", "ortak film", Modifier.weight(1f))
                Stat("${h.optInt("togetherCount")}", "aynı gün", Modifier.weight(1f))
                Stat(h.int("agreement")?.let { "%$it" } ?: "–", "puan uyumu", Modifier.weight(1f))
            }
            listOf("together" to "Aynı gün izlediklerimiz", "bothLoved" to "İkimiz de bayıldık", "fights" to "Anlaşamadıklarımız").forEach { (k, t) ->
                val films = h.a(k).objs()
                if (films.isNotEmpty()) {
                    T(t, 15, FontWeight.ExtraBold)
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        films.forEach { f ->
                            Column(Modifier.width(84.dp)) {
                                AsyncImage(f.str("poster_url"), null, contentScale = ContentScale.Crop, modifier = Modifier.width(84.dp).height(124.dp).clip(RoundedCornerShape(6.dp)).background(C.kraft))
                                T(f.optString("name"), 11, FontWeight.Bold, maxLines = 2)
                                T("A ${fmt(f.dbl("asya"))} · Y ${fmt(f.dbl("yasin"))}", 10, FontWeight.SemiBold, C.mute)
                            }
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(30.dp))
    }
}

@Composable fun Stat(v: String, t: String, modifier: Modifier) =
    Column(modifier.clip(RoundedCornerShape(16.dp)).background(Color.White).padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        T(v, 22, FontWeight.ExtraBold, C.burg); T(t, 11, FontWeight.SemiBold, C.mute)
    }

// ---------------------------------------------------------------- MISIR'IN ODASI

@Composable fun PetScreen() {
    var room by remember { mutableStateOf<JSONObject?>(null) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) { runCatching { room = Api.obj("/room") } }
    val p = Model.summary?.o("pet")
    var editing by remember { mutableStateOf(false) }
    if (editing) PetEditDialog(p) { editing = false }
    val spots = mapOf("saksi" to listOf(118f, 236f, 46f, 42f), "akvaryum" to listOf(4f, 226f, 76f, 68f), "hamak" to listOf(170f, 150f, 66f, 60f), "projeksiyon" to listOf(206f, 292f, 64f, 58f))
    val icons = mapOf("kedi_agaci" to R.drawable.item_kedi_agaci, "saksi" to R.drawable.item_saksi, "akvaryum" to R.drawable.item_akvaryum, "hamak" to R.drawable.item_hamak, "projeksiyon" to R.drawable.item_projeksiyon)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            T("${p?.str("name") ?: "Rıfkıcan"}'ın odası", 24, FontWeight.ExtraBold, maxLines = 1); Spacer(Modifier.width(8.dp))
            CircleButton(Icons.Filled.Edit, size = 32.dp) { editing = true }
            Spacer(Modifier.weight(1f))
            Row(Modifier.clip(RoundedCornerShape(50)).background(C.kraft).padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.Pets, null, tint = C.brown, modifier = Modifier.size(14.dp)); Spacer(Modifier.width(4.dp)); T("${room?.optInt("pati") ?: 0}", 13, FontWeight.ExtraBold, C.brown)
            }
        }
        BoxWithConstraints(Modifier.fillMaxWidth().aspectRatio(358f / 400f).clip(RoundedCornerShape(26.dp))) {
            val s = maxWidth.value / 358f
            Image(painterResource(R.drawable.room), null, Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
            AsyncImage(Api.image("/cover.jpg"), null, contentScale = ContentScale.Crop, modifier = Modifier.offset((192 * s).dp, (46 * s).dp).size((58 * s).dp, (64 * s).dp))
            room?.a("items")?.objs()?.filter { it.optBoolean("owned") && spots.containsKey(it.optString("key")) }?.forEach { it ->
                val r = spots.getValue(it.optString("key"))
                Image(painterResource(icons.getValue(it.optString("key"))), null, Modifier.offset((r[0] * s).dp, (r[1] * s).dp).size((r[2] * s).dp, (r[3] * s).dp))
            }
            CatImage("pet", (141 * s).dp, Modifier.offset((116 * s).dp, ((400 - 26 - 141) * s).dp).width((136 * s).dp).tap("misir.sev") { Model.run(done = "Sevildi, mırladı") { Api.pet("pet") } })
            listOf(Triple("Oyna", "play", listOf(212f, 222f)), Triple("Mama", "feed", listOf(266f, 320f)), Triple("Uyut", "sleep", listOf(12f, 286f))).forEach { (t, a, xy) ->
                Box(Modifier.offset((xy[0] * s).dp, (xy[1] * s).dp).clip(RoundedCornerShape(50)).background(Color.White).border(1.5.dp, C.ink, RoundedCornerShape(50))
                    .tap("misir.$a") { Model.run(done = mapOf("feed" to "Mama verildi", "play" to "Oynadınız", "sleep" to "Uykuya daldı")[a]) { Api.pet(a) } }.padding(horizontal = 12.dp, vertical = 6.dp)) { T(t, 12, FontWeight.Bold) }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            listOf(Triple("Tokluk", "hunger", Color(0xFF9A6B43)), Triple("Mutluluk", "happiness", C.burg), Triple("Enerji", "energy", C.leaf)).forEach { (t, k, col) ->
                Column(Modifier.weight(1f)) {
                    Row { T(t, 11, FontWeight.Bold); Spacer(Modifier.weight(1f)); T("${p?.optInt(k) ?: 0}", 11, FontWeight.Bold) }
                    Bar((p?.optInt(k) ?: 0) / 100f, col)
                }
            }
        }
        T(p?.str("mood") ?: "", 13, FontWeight.Bold, C.burg)
        T("Odayı süsle", 16, FontWeight.ExtraBold)
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            room?.a("items")?.objs()?.forEach { it ->
                val owned = it.optBoolean("owned")
                Column(Modifier.width(108.dp).clip(RoundedCornerShape(16.dp)).background(Color.White).border(BorderStroke(if (owned) 2.dp else 1.5.dp, if (owned) C.leaf else C.line), RoundedCornerShape(16.dp))
                    .tap("oda.${it.optString("key")}") {
                        if (!owned) scope.launch { runCatching { room = JSONObject(Api.post("/room/buy", JSONObject().put("key", it.optString("key")))) }.onFailure { e -> Model.error = e.message } }
                    }.padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    icons[it.optString("key")]?.let { r -> Image(painterResource(r), null, Modifier.size(64.dp, 58.dp)) }
                    T(it.optString("name"), 12, FontWeight.Bold)
                    T(if (owned) "Odada" else "${it.optInt("price")} pati", 11, FontWeight.Bold, if (owned) C.darkLeaf else C.brown)
                }
            }
        }
        T("Pati kazan: ${room?.str("earn") ?: ""}", 11, color = C.mute)
        Row(verticalAlignment = Alignment.CenterVertically) {
            T("Uygulama sesleri", 14, FontWeight.Bold); Spacer(Modifier.weight(1f))
            var on by remember { mutableStateOf(Store.sounds) }
            Switch(on, { on = it; Store.sounds = it; if (it) Sounds.chime() }, colors = SwitchDefaults.colors(checkedTrackColor = C.leaf))
        }
        Spacer(Modifier.height(30.dp))
    }
}

// ---------------------------------------------------------------- AJANDA

@Composable fun AgendaScreen() {
    var exams by remember { mutableStateOf<List<JSONObject>>(emptyList()) }
    var month by remember { mutableStateOf(YearMonth.now(ISTANBUL)) }
    var adding by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(LocalDate.now(ISTANBUL).toString()) }
    var time by remember { mutableStateOf("09:30") }
    val scope = rememberCoroutineScope()
    suspend fun load() { runCatching { exams = Api.arr("/exams?all=1").objs() } }
    LaunchedEffect(Unit) { load() }
    fun localOf(e: JSONObject) = runCatching { Instant.parse(e.optString("at")).atZone(ISTANBUL).toLocalDateTime() }.getOrNull()
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        T("Ajanda", 28, FontWeight.ExtraBold)
        exams.mapNotNull { e -> localOf(e)?.let { e to it } }.filter { it.second.isAfter(LocalDateTime.now(ISTANBUL)) }.minByOrNull { it.second }?.let { (e, at) ->
            Card(bg = C.darkLeaf) {
                T("SIRADAKİ SINAV", 11, FontWeight.Bold, C.kraft)
                T("${java.time.temporal.ChronoUnit.DAYS.between(LocalDate.now(ISTANBUL), at.toLocalDate())} gün sonra", 26, FontWeight.ExtraBold, Color.White)
                T("${nameOf(e.str("user"))} · ${e.optString("title")} · ${at.format(DateTimeFormatter.ofPattern("HH:mm"))}", 13, color = C.kraft)
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            T(month.format(DateTimeFormatter.ofPattern("MMMM yyyy", TR)).replaceFirstChar { it.uppercase() }, 20, FontWeight.ExtraBold); Spacer(Modifier.weight(1f))
            CircleButton(Icons.Filled.ChevronLeft, Color.White) { month = month.minusMonths(1) }; Spacer(Modifier.width(6.dp))
            CircleButton(Icons.Filled.ChevronRight, Color.White) { month = month.plusMonths(1) }; Spacer(Modifier.width(6.dp))
            CircleButton(Icons.Filled.Add, C.burg, Color.White) { adding = !adding }
        }
        if (adding) Card {
            OutlinedTextField(title, { title = it }, label = { T("Ne? (ör. Micro sınavı)", 12) }, singleLine = true, modifier = Modifier.fillMaxWidth())
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(date, { date = it }, label = { T("Tarih (YYYY-AA-GG)", 11) }, singleLine = true, modifier = Modifier.weight(1.4f))
                OutlinedTextField(time, { time = it }, label = { T("Saat", 11) }, singleLine = true, modifier = Modifier.weight(1f))
            }
            Pill("Ekle", modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) {
                val at = runCatching { LocalDateTime.of(LocalDate.parse(date), LocalTime.parse(time)).atZone(ISTANBUL).toInstant().toString() }.getOrNull()
                if (title.isBlank() || at == null) { Model.error = "Başlık, tarih ve saati kontrol et"; return@Pill }
                scope.launch { runCatching { Api.post("/exams", JSONObject().put("title", title).put("at", at)) }.onFailure { Model.error = it.message }; title = ""; adding = false; load() }
            }
        }
        val byDay = exams.mapNotNull { e -> localOf(e)?.let { e to it } }.groupBy { it.second.toLocalDate() }
        val first = month.atDay(1); val pad = first.dayOfWeek.value - 1
        Row { listOf("Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz").forEach { T(it, 11, FontWeight.Bold, C.mute, Modifier.weight(1f)) } }
        (0 until (pad + month.lengthOfMonth() + 6) / 7).forEach { w ->
            Row {
                (0 until 7).forEach { d ->
                    val n = w * 7 + d - pad + 1
                    Column(Modifier.weight(1f).height(54.dp).padding(1.dp).clip(RoundedCornerShape(8.dp)).background(if (n in 1..month.lengthOfMonth()) Color.White else Color.Transparent).padding(3.dp)) {
                        if (n in 1..month.lengthOfMonth()) {
                            val day = month.atDay(n)
                            T("$n", 11, FontWeight.Bold, if (day == LocalDate.now(ISTANBUL)) C.burg else C.ink)
                            byDay[day]?.take(2)?.forEach { (e, _) -> T(e.optString("title"), 8, FontWeight.SemiBold, C.of(e.str("user")), maxLines = 1) }
                        }
                    }
                }
            }
        }
        T("Bu ay", 15, FontWeight.ExtraBold)
        byDay.filterKeys { YearMonth.from(it) == month }.toSortedMap().forEach { (_, list) ->
            list.forEach { (e, at) ->
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color.White).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.width(4.dp).height(30.dp).background(C.of(e.str("user")))); Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        T(e.optString("title"), 14, FontWeight.Bold)
                        T("${nameOf(e.str("user"))} · ${at.format(DateTimeFormatter.ofPattern("d MMMM HH:mm", TR))}", 11, color = C.mute)
                    }
                    Icon(Icons.Outlined.Delete, null, tint = C.burg, modifier = Modifier.size(22.dp).tap {
                        scope.launch { runCatching { Api.raw("DELETE", "/exams/${e.optInt("id")}") }; load() }
                    })
                }
            }
        }
        Spacer(Modifier.height(30.dp))
    }
}


/** Ortak yavrunun ismi, kürkü ve gözleri */
@Composable fun PetEditDialog(p: JSONObject?, close: () -> Unit) {
    var name by remember { mutableStateOf(p?.str("name") ?: "Rıfkıcan") }
    var fur by remember { mutableStateOf<String?>(null) }
    var eyes by remember { mutableStateOf<String?>(null) }
    var opts by remember { mutableStateOf<JSONObject?>(null) }
    val scope = rememberCoroutineScope()
    LaunchedEffect(Unit) { runCatching { opts = JSONObject(Api.raw("GET", "/cats/options", auth = false)) } }
    @Composable fun chips(key: String, sel: String?, pick: (String) -> Unit) {
        val o = opts?.o(key) ?: return
        o.keys().asSequence().toList().sortedBy { o.optString(it) }.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                row.forEach { k ->
                    Box(Modifier.weight(1f).height(36.dp).clip(RoundedCornerShape(10.dp)).background(if (sel == k) C.leaf else C.paper).tap { pick(k) },
                        contentAlignment = Alignment.Center) { T(o.optString(k), 12, FontWeight.SemiBold, if (sel == k) Color.White else C.ink, maxLines = 1) }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
    AlertDialog(onDismissRequest = close, containerColor = Color.White,
        title = { T("Yavrumuzu düzenle", 18, FontWeight.ExtraBold) },
        text = {
            Column(Modifier.heightIn(max = 460.dp).verticalScroll(rememberScrollState())) {
                OutlinedTextField(name, { name = it.take(24) }, label = { T("İsim", 12) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                T("Kürk", 14, FontWeight.ExtraBold, modifier = Modifier.padding(top = 10.dp, bottom = 6.dp)); chips("fur", fur) { fur = it }
                T("Gözler", 14, FontWeight.ExtraBold, modifier = Modifier.padding(top = 6.dp, bottom = 6.dp)); chips("eyes", eyes) { eyes = it }
                T("İkinizin ortak yavrusu: değiştirince ${nameOf(Model.partner)}'da da değişir.", 11, color = C.mute)
            }
        },
        confirmButton = { TextButton({
            scope.launch {
                runCatching { Api.raw("PUT", "/pet", JSONObject().apply { if (name.isNotBlank()) put("name", name.trim()); fur?.let { put("fur", it) }; eyes?.let { put("eyes", it) } }) }
                    .onFailure { Model.error = it.message }
                CatCache.clear(); Model.refresh(); close()
            }
        }) { T("Kaydet", 14, FontWeight.Bold, C.burg) } },
        dismissButton = { TextButton(close) { T("Vazgeç", 14) } })
}
