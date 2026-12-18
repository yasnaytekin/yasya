package com.yasin.yasya

import android.content.Context
import android.os.Build
import androidx.compose.animation.core.*
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.ImageLoader
import coil.compose.AsyncImage
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Hareketli GIF'leri de oynatan resim yükleyici */
object Gif {
    private var loader: ImageLoader? = null
    fun loader(c: Context): ImageLoader = loader ?: ImageLoader.Builder(c.applicationContext).components {
        if (Build.VERSION.SDK_INT >= 28) add(ImageDecoderDecoder.Factory()) else add(GifDecoder.Factory())
    }.build().also { loader = it }
}

val REACT_EMOJI = listOf("kalp" to "❤️", "ask" to "😍", "gul" to "😂", "duygu" to "🥹", "ates" to "🔥", "opucuk" to "😘")
val REACT_GIFS = listOf("kalp" to "Kalp", "saril" to "Sarıl", "opucuk" to "Öpücük", "selam" to "Selam", "zipla" to "Zıpla", "gul" to "Kahkaha", "duygulandim" to "Duygulandım", "sok" to "Şok")

/**
 * Fotoğraf görüntüleyici: arkada fotoğrafın bulanık hali, ortada polaroid, altında el yazısı not,
 * emoji ve kedili GIF tepkileri. Sağa sola kaydırarak günün diğer fotoğraflarına geçilir.
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable fun PhotoViewer(photos: List<JSONObject>, start: Int, day: String?, onClose: () -> Unit, onChanged: () -> Unit) {
    val list = remember(photos) { photos.filter { !it.optBoolean("locked") }.toMutableStateList() }
    if (list.isEmpty()) { LaunchedEffect(Unit) { onClose() }; return }
    val pager = rememberPagerState(initialPage = list.indexOfFirst { it.optInt("id") == photos.getOrNull(start)?.optInt("id") && it.optString("kind") == photos.getOrNull(start)?.optString("kind") }.coerceAtLeast(0)) { list.size }
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    var gifOpen by remember { mutableStateOf(false) }

    fun react(p: JSONObject, emoji: String? = null, gif: String? = null) {
        val i = list.indexOfFirst { it.optInt("id") == p.optInt("id") && it.optString("kind") == p.optString("kind") }
        scope.launch {
            runCatching {
                JSONObject(Api.post("/photos/react", JSONObject().put("kind", p.optString("kind")).put("id", p.optInt("id")).apply {
                    if (emoji != null) put("emoji", emoji); if (gif != null) put("gif", gif)
                }))
            }.onSuccess { r ->
                if (i >= 0) list[i] = JSONObject(p.toString()).put("reactions", r.a("reactions"))
                if (r.optBoolean("added")) Sounds.pop()
                onChanged()
            }.onFailure { Model.error = it.message }
        }
    }

    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = true)) {
        val cur = list.getOrNull(pager.currentPage)
        Box(Modifier.fillMaxSize().background(Color(0xFF1C1714))) {
            // arka plan: fotoğrafın kendisi, büyütülmüş ve bulanık (Android 12+), üstünde koyu örtü
            cur?.let {
                AsyncImage(Api.image(it.str("url")), null, contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize().scale(1.2f).then(if (Build.VERSION.SDK_INT >= 31) Modifier.blur(40.dp) else Modifier))
            }
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xCC1C1714), Color(0x991C1714), Color(0xEE1C1714)))))
            Column(Modifier.fillMaxSize().padding(top = 12.dp, bottom = 12.dp)) {
                // üst çubuk
                Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                    CircleButton(Icons.Filled.Close, bg = Color.White.copy(alpha = 0.14f), fg = Color.White) { onClose() }
                    Spacer(Modifier.weight(1f))
                    if (list.size > 1) T("${pager.currentPage + 1} / ${list.size}", 13, FontWeight.Bold, Color.White.copy(alpha = 0.8f))
                    Spacer(Modifier.weight(1f))
                    if (cur?.str("user") == Model.me) CircleButton(Icons.Filled.Delete, bg = Color.White.copy(alpha = 0.14f), fg = Color.White) {
                        val path = if (cur.str("kind") == "moment") "/photos/m/${cur.optInt("id")}" else "/photos/$day"
                        val idx = pager.currentPage
                        Model.run(done = "Fotoğraf silindi") { Api.raw("DELETE", path); list.removeAt(idx); onChanged(); if (list.isEmpty()) onClose() }
                    } else Spacer(Modifier.size(40.dp))
                }
                HorizontalPager(pager, Modifier.weight(1f).fillMaxWidth(), pageSpacing = 14.dp) { page ->
                    val p = list[page]
                    BoxWithConstraints(Modifier.fillMaxSize().padding(horizontal = 28.dp, vertical = 12.dp), contentAlignment = Alignment.Center) {
                        Polaroid(p, if (page % 2 == 0) -2f else 1.6f, maxWidth, maxHeight)
                    }
                }
                // tepkiler
                cur?.let { p ->
                    val rs = p.a("reactions").objs()
                    val mine = rs.filter { it.str("user") == Model.me }.mapNotNull { it.str("emoji") }.toSet()
                    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp).horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        REACT_EMOJI.forEach { (k, e) ->
                            val on = k in mine
                            val n = rs.count { it.str("emoji") == k }
                            Row(Modifier.height(44.dp).clip(RoundedCornerShape(50)).background(if (on) Color(0xFFF4DDE3) else Color.White.copy(alpha = 0.14f))
                                .tap("foto.tepki.$k") { react(p, emoji = k) }.padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                                T(e, 20)
                                if (n > 0) { Spacer(Modifier.width(4.dp)); T("$n", 13, FontWeight.Bold, if (on) C.burg else Color.White) }
                            }
                        }
                        Row(Modifier.height(44.dp).clip(RoundedCornerShape(50)).background(C.burg).tap("foto.gif") { gifOpen = true }.padding(horizontal = 14.dp),
                            verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Pets, null, tint = Color.White, modifier = Modifier.size(16.dp)); Spacer(Modifier.width(6.dp)); T("GIF", 14, FontWeight.ExtraBold, Color.White)
                        }
                    }
                }
            }
            // GIF seçici: kendi kedinin hareketli halleri
            if (gifOpen && cur != null) {
                Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.5f)).tap(sound = false) { gifOpen = false }, contentAlignment = Alignment.BottomCenter) {
                    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp)).background(C.paper)
                        .tap(sound = false) {}.padding(16.dp)) {
                        T("Kedinle tepki ver", 18, FontWeight.ExtraBold)
                        T("Sağa kaydır, birine dokun · ${nameOf(cur.str("user"))} bildirimle görecek", 12, color = C.mute)
                        Spacer(Modifier.height(10.dp))
                        Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            REACT_GIFS.forEach { (k, ad) ->
                                Column(Modifier.width(124.dp).clip(RoundedCornerShape(16.dp)).background(Color.White).tap("foto.gif.$k") { gifOpen = false; react(cur, gif = k) },
                                    horizontalAlignment = Alignment.CenterHorizontally) {
                                    AsyncImage(Api.image("/gifs/${Model.me}-$k.gif"), null, imageLoader = Gif.loader(ctx), modifier = Modifier.size(116.dp))
                                    T(ad, 12, FontWeight.Bold, modifier = Modifier.padding(bottom = 8.dp), maxLines = 1)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable private fun Polaroid(p: JSONObject, tilt: Float, boxW: androidx.compose.ui.unit.Dp, boxH: androidx.compose.ui.unit.Dp) {
    val ctx = LocalContext.current
    val rs = p.a("reactions").objs()
    val gifs = rs.filter { it.str("gifUrl") != null }
    Box {
        Column(Modifier.rotate(tilt).background(Color(0xFFFBF8F1)).padding(12.dp).padding(bottom = 4.dp)) {
            val w = p.optInt("width", 3); val h = p.optInt("height", 4)
            val ratio = if (w > 0 && h > 0) (w.toFloat() / h).coerceIn(0.56f, 1.4f) else 0.75f
            // polaroid alana sığsın: kenar boşluğu ve not satırı düşülür
            val footer = if (p.str("caption").isNullOrBlank()) 42.dp else 70.dp
            val maxW = (boxW - 24.dp).coerceAtLeast(120.dp); val maxH = (boxH - 28.dp - footer).coerceAtLeast(120.dp)
            val imgW = minOf(maxW, maxH * ratio); val imgH = imgW / ratio
            AsyncImage(Api.image(p.str("url")), null, contentScale = ContentScale.Crop,
                modifier = Modifier.size(imgW, imgH).background(C.kraft))
            Row(Modifier.width(imgW).padding(top = 10.dp, start = 4.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    p.str("caption")?.takeIf { it.isNotBlank() }?.let {
                        androidx.compose.material3.Text(it, style = pop(16.sp, FontWeight.SemiBold, C.ink).copy(fontStyle = FontStyle.Italic), maxLines = 2)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(7.dp).clip(CircleShape).background(C.of(p.optString("user")))); Spacer(Modifier.width(5.dp))
                        T("${nameOf(p.str("user"))} · ${timeOf(p.optString("at"))}", 12, FontWeight.SemiBold, C.mute)
                    }
                }
                Spacer(Modifier.width(8.dp))
                // emoji tepkileri polaroidin köşesinde
                val es = rs.mapNotNull { r -> r.str("e")?.let { it to r.optString("user") } }
                if (es.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy((-6).dp)) {
                    es.takeLast(4).forEach { (e, u) ->
                        Box(Modifier.size(30.dp).clip(CircleShape).background(Color.White).border(2.dp, C.of(u), CircleShape), contentAlignment = Alignment.Center) { T(e, 15) }
                    }
                }
            }
        }
        // GIF tepkileri: polaroidin üstüne yapıştırılmış hareketli çıkartma
        gifs.takeLast(2).forEachIndexed { i, g ->
            val bob by rememberInfiniteTransition(label = "gif").animateFloat(-3f, 3f, infiniteRepeatable(tween(1400, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "bob")
            Box(Modifier.align(if (i == 0) Alignment.BottomEnd else Alignment.BottomStart).offset(x = if (i == 0) 12.dp else (-12).dp, y = (12 + bob).dp)
                .rotate(if (i == 0) 8f else -8f).size(80.dp).clip(RoundedCornerShape(18.dp)).background(Color(0xFFFBF8F1))
                .border(3.dp, C.of(g.optString("user")), RoundedCornerShape(18.dp))) {
                AsyncImage(Api.image(g.str("gifUrl")), null, imageLoader = Gif.loader(ctx), modifier = Modifier.fillMaxSize())
            }
        }
    }
}
