package com.yasin.yasya

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.caverock.androidsvg.SVG
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object C {
    val ink = Color(0xFF2E2420); val paper = Color(0xFFF6F3EA); val leaf = Color(0xFF4F7A4A); val darkLeaf = Color(0xFF2F4A2C)
    val burg = Color(0xFF8E2B45); val brown = Color(0xFF6B4226); val kraft = Color(0xFFE9DCC6); val mute = Color(0xFF6B5D52)
    val sage = Color(0xFFE7EEDC); val pink = Color(0xFFF2C9D3); val line = Color(0xFFE3DCCD)
    fun of(u: String?) = if (u == "asya") burg else leaf
}

val Poppins = FontFamily(
    Font(R.font.poppins_regular, FontWeight.Normal), Font(R.font.poppins_medium, FontWeight.Medium),
    Font(R.font.poppins_semibold, FontWeight.SemiBold), Font(R.font.poppins_bold, FontWeight.Bold),
    Font(R.font.poppins_extrabold, FontWeight.ExtraBold),
)
fun pop(size: TextUnit, w: FontWeight = FontWeight.Normal, color: Color = C.ink) = TextStyle(fontFamily = Poppins, fontSize = size, fontWeight = w, color = color)

@Composable fun T(text: String, size: Int = 14, w: FontWeight = FontWeight.Normal, color: Color = C.ink, modifier: Modifier = Modifier, maxLines: Int = Int.MAX_VALUE,
                  align: androidx.compose.ui.text.style.TextAlign? = null) =
    Text(text, style = pop(size.sp, w, color), modifier = modifier, maxLines = maxLines, textAlign = align, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)

/** Tıklanınca ses çıkaran sade düğme alanı */
fun Modifier.tap(name: String? = null, sound: Boolean = true, onClick: () -> Unit): Modifier = this.clickable(
    interactionSource = MutableInteractionSource(), indication = null
) { if (sound) Sounds.tap(); name?.let { Tracker.tap(it) }; onClick() }

@Composable fun Pill(text: String, bg: Color = C.burg, fg: Color = Color.White, icon: ImageVector? = null, height: Dp = 48.dp, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Row(modifier.height(height).clip(RoundedCornerShape(50)).background(bg).tap(onClick = onClick).padding(horizontal = 18.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
        if (icon != null) { Icon(icon, null, tint = fg, modifier = Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)) }
        T(text, 14, FontWeight.Bold, fg)
    }
}

@Composable fun OutlinePill(text: String, selected: Boolean = false, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Box(modifier.height(46.dp).clip(RoundedCornerShape(50)).background(if (selected) C.leaf else Color.White)
        .border(BorderStroke(if (selected) 0.dp else 2.dp, C.ink), RoundedCornerShape(50)).tap(onClick = onClick), contentAlignment = Alignment.Center) {
        T(text, if (text.length > 10) 12 else 14, FontWeight.Bold, if (selected) Color.White else C.ink)
    }
}

@Composable fun Card(modifier: Modifier = Modifier, bg: Color = Color.White, content: @Composable ColumnScope.() -> Unit) =
    Column(modifier.clip(RoundedCornerShape(20.dp)).background(bg).padding(16.dp), content = content)

@Composable fun Bar(value: Float, color: Color, track: Color = C.kraft, height: Dp = 8.dp) {
    Box(Modifier.fillMaxWidth().height(height).clip(RoundedCornerShape(50)).background(track)) {
        Box(Modifier.fillMaxWidth(value.coerceIn(0f, 1f)).fillMaxHeight().clip(RoundedCornerShape(50)).background(color))
    }
}

@Composable fun CircleButton(icon: ImageVector, bg: Color = C.kraft, fg: Color = C.ink, size: Dp = 40.dp, onClick: () -> Unit) {
    Box(Modifier.size(size).clip(CircleShape).background(bg).tap(onClick = onClick), contentAlignment = Alignment.Center) {
        Icon(icon, null, tint = fg, modifier = Modifier.size(size * 0.45f))
    }
}

// ---- Kediler: sunucunun SVG'sini bitmap'e çevirip bellekte tutar
object CatCache {
    val mem = mutableMapOf<String, Bitmap>()
    var version by mutableIntStateOf(0)
    suspend fun load(path: String, w: Int = 540): Bitmap? = withContext(Dispatchers.IO) {
        mem[path]?.let { return@withContext it }
        runCatching {
            val svg = SVG.getFromString(Api.svg(path))
            val vb = svg.documentViewBox
            val ratio = if (vb != null && vb.width() > 0) vb.height() / vb.width() else 1.04f
            val h = (w * ratio).toInt()
            svg.setDocumentWidth(w.toFloat()); svg.setDocumentHeight(h.toFloat())
            val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            svg.renderToCanvas(Canvas(bmp))
            bmp
        }.getOrNull()?.also { mem[path] = it }
    }
    fun clear() { mem.clear(); version++ }
}

/** key: "asya-film", "yasin-steps", "pet" */
@Composable fun CatImage(key: String, height: Dp, modifier: Modifier = Modifier) {
    val path = if (key == "pet") "/pet.svg" else key.split("-").let { "/cats/${it[0]}/${it.getOrElse(1) { "film" }}.svg" }
    var bmp by remember(key, CatCache.version) { mutableStateOf(CatCache.mem[path]) }
    LaunchedEffect(key, CatCache.version) { if (bmp == null) bmp = CatCache.load(path) }
    Box(modifier.height(height), contentAlignment = Alignment.BottomCenter) {
        bmp?.let { Image(it.asImageBitmap(), null, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxHeight()) }
    }
}
