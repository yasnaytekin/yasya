package com.yasin.yasya

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.caverock.androidsvg.SVG
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/** Kedinin gardırobu: kürk, göz, kıyafet, şapka, aksesuar, gözlük (iOS'takiyle aynı) */
@Composable fun WardrobeScreen() {
    val me = Model.me
    val tabs = listOf("fur" to "Kürk", "eyes" to "Göz", "outfit" to "Kıyafet", "hat" to "Şapka", "neck" to "Aksesuar", "face" to "Gözlük")
    var options by remember { mutableStateOf<JSONObject?>(null) }
    var profile by remember { mutableStateOf<JSONObject?>(null) }
    var tab by remember { mutableStateOf("hat") }
    var preview by remember { mutableStateOf<Bitmap?>(null) }
    var saving by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    suspend fun renderPreview() {
        preview = withContext(Dispatchers.IO) {
            runCatching {
                val svg = SVG.getFromString(Api.svg("/cats/$me/film.svg?scene=normal&v=${System.currentTimeMillis()}"))
                val w = 520; val vb = svg.documentViewBox
                val h = (w * (if (vb != null && vb.width() > 0) vb.height() / vb.width() else 1.04f)).toInt()
                svg.setDocumentWidth(w.toFloat()); svg.setDocumentHeight(h.toFloat())
                Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).also { svg.renderToCanvas(Canvas(it)) }
            }.getOrNull()
        } ?: preview
    }
    LaunchedEffect(Unit) {
        runCatching { options = Api.obj("/cats/options") }
        runCatching { profile = Api.obj("/cats/$me").o("profile") }
        renderPreview()
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 30.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            T("Gardırop", 28, FontWeight.ExtraBold)
            Spacer(Modifier.weight(1f))
            val fur = profile?.str("fur")?.let { options?.o("fur")?.str(it) } ?: ""
            T("${nameOf(me)} · $fur", 12, FontWeight.Bold, C.burg, maxLines = 1)
        }
        // ayna
        Box(Modifier.size(190.dp, 218.dp).clip(androidx.compose.foundation.shape.GenericShape { s, _ -> addOval(androidx.compose.ui.geometry.Rect(0f, 0f, s.width, s.height)) })
            .background(C.sage).border(10.dp, C.brown, androidx.compose.foundation.shape.GenericShape { s, _ -> addOval(androidx.compose.ui.geometry.Rect(0f, 0f, s.width, s.height)) }),
            contentAlignment = Alignment.Center) {
            preview?.let { Image(it.asImageBitmap(), null, contentScale = ContentScale.Fit, modifier = Modifier.size(170.dp, 178.dp).padding(top = 8.dp)) }
            if (saving || preview == null) CircularProgressIndicator(color = C.burg, modifier = Modifier.size(28.dp))
        }
        // askı rafı
        Column(Modifier.fillMaxWidth()) {
            Box(Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(3.dp)).background(C.brown))
            Row(Modifier.fillMaxWidth()) {
                tabs.forEachIndexed { i, (k, title) ->
                    Column(Modifier.weight(1f).rotate(listOf(-4f, 3f, -2f, 4f, -3f, 2f)[i]), horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(Modifier.width(2.dp).height(12.dp).background(C.brown))
                        T(title, 11, FontWeight.Bold, if (tab == k) Color.White else C.ink,
                            Modifier.clip(RoundedCornerShape(8.dp)).background(if (tab == k) C.burg else C.kraft).tap("gardrop.$k") { tab = k }
                                .padding(horizontal = 6.dp, vertical = 6.dp), maxLines = 1)
                    }
                }
            }
        }
        // seçenekler
        val opts = options?.o(tab)?.let { o -> o.keys().asSequence().map { it to (o.str(it) ?: it) }.toList() }.orEmpty()
            .sortedWith(compareBy({ if (it.first == "yok") 0 else 1 }, { it.second }))
        val current = profile?.str(tab)
        opts.chunked(4).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                row.forEach { (key, label) ->
                    val on = current == key
                    Box(Modifier.weight(1f).height(54.dp).clip(RoundedCornerShape(12.dp)).background(if (on) C.leaf else Color.White)
                        .border(BorderStroke(if (on) 0.dp else 1.5.dp, C.line), RoundedCornerShape(12.dp))
                        .tap("gardrop.sec") {
                            if (saving || on) return@tap
                            profile = JSONObject(profile?.toString() ?: "{}").put(tab, key)
                            val t = tab
                            saving = true
                            scope.launch {
                                runCatching { Api.raw("PUT", "/cats/me/profile", JSONObject().put(t, key)) }
                                    .onSuccess { renderPreview(); CatCache.clear(); Model.notice = "$label giydirildi"; Model.refresh() }
                                    .onFailure { Model.error = it.message }
                                saving = false
                            }
                        }.padding(4.dp), contentAlignment = Alignment.Center) {
                        T(label, 11, FontWeight.SemiBold, if (on) Color.White else C.ink, maxLines = 2, align = TextAlign.Center)
                    }
                }
                repeat(4 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        T("Seçtiğin her şey widget'lara ve ${nameOf(Model.partner)}'nın ekranına da yansır.", 11, color = C.mute)
    }
}
