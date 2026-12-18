package com.yasin.yasya

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import org.json.JSONObject
import java.time.LocalTime

// ---------------------------------------------------------------- PİL
object BatterySync {
    fun read(c: Context): Pair<Int, Boolean>? {
        val i: Intent = c.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return null
        val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1); val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
        if (level < 0 || scale <= 0) return null
        val st = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
        val charging = st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL
        return (level * 100 / scale) to charging
    }
    suspend fun push(c: Context) {
        if (!Store.paired) return
        val (lv, ch) = read(c) ?: return
        runCatching { Api.post("/battery", JSONObject().put("level", lv).put("charging", ch)) }
    }
}

/** "Asya %23 · 10 dk" gibi kısa pil etiketi; veri yoksa null */
fun batteryLabel(b: JSONObject?): String? {
    if (b == null) return null
    val lv = b.optInt("level", -1); if (lv < 0) return null
    val ago = b.optInt("agoMin", 0)
    val t = if (ago < 2) "" else if (ago < 60) " · ${ago} dk" else if (ago < 1440) " · ${ago / 60} sa" else " · eski"
    return "%$lv" + (if (b.optBoolean("charging")) " şarjda" else "") + t
}

@Composable fun BatteryChip(b: JSONObject?, modifier: Modifier = Modifier) {
    val label = batteryLabel(b) ?: return
    val lv = b!!.optInt("level"); val ch = b.optBoolean("charging")
    val c = when { ch -> C.leaf; lv < 15 -> Color(0xFFD9465A); lv < 35 -> Color(0xFFE8A23A); else -> C.ink }
    Row(modifier.clip(RoundedCornerShape(50)).background(Color.White.copy(alpha = 0.9f)).padding(horizontal = 7.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(if (ch) Icons.Filled.BatteryChargingFull else if (lv < 15) Icons.Filled.BatteryAlert else Icons.Filled.BatteryStd, null, tint = c, modifier = Modifier.size(12.dp))
        Spacer(Modifier.width(2.dp)); T(label, 10, FontWeight.Bold, c, maxLines = 1)
    }
}

// ---------------------------------------------------------------- SU
/** Gün içinde bu saate kadar içilmiş olması beklenen bardak (08:00-22:00 arası yayılır) */
fun waterExpected(goal: Int): Int {
    val h = LocalTime.now(ISTANBUL).let { it.hour + it.minute / 60.0 }
    return (goal * ((h - 8) / 14).coerceIn(0.0, 1.0)).toInt()
}

/**
 * Ekranın sağ kenarında, ortada duran su sayacı. Kapalıyken iki ince şişe (sen / o),
 * dokununca açılır: bardak ekle/çıkar, karşı taraf geride kaldıysa hatırlat.
 */
@Composable fun WaterEdge(modifier: Modifier = Modifier) {
    val s = Model.summary
    val w = s?.o("water") ?: return
    val goal = w.optInt("goal", 8)
    val me = Model.me; val partner = Model.partner
    val mine = w.o(me)?.optInt("glasses") ?: 0
    val theirs = w.o(partner)?.optInt("glasses") ?: 0
    var open by remember { mutableStateOf(false) }
    var local by remember(mine) { mutableIntStateOf(mine) }
    val behind = theirs < waterExpected(goal) - 1
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        AnimatedVisibility(open, enter = expandHorizontally(expandFrom = Alignment.End), exit = shrinkHorizontally(shrinkTowards = Alignment.End)) {
            Column(Modifier.width(190.dp).clip(RoundedCornerShape(topStart = 22.dp, bottomStart = 22.dp)).background(C.ink).padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)) {
                T("Su", 15, FontWeight.ExtraBold, Color.White)
                // ben
                Column {
                    T("Sen · $local/$goal bardak", 12, FontWeight.Bold, Color(0xFFBFD9F2))
                    Spacer(Modifier.height(4.dp)); Cups(local, goal, 11.dp)
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Box(Modifier.size(38.dp).clip(CircleShape).background(Color.White.copy(alpha = 0.12f)).tap("su.eksi") {
                            if (local > 0) { local--; Model.run(sound = false) { Api.post("/water", JSONObject().put("delta", -1)) } }
                        }, contentAlignment = Alignment.Center) { Icon(Icons.Filled.Remove, null, tint = Color.White, modifier = Modifier.size(18.dp)) }
                        Row(Modifier.weight(1f).height(38.dp).clip(RoundedCornerShape(50)).background(Color(0xFF4E9AD6)).tap("su.arti") {
                            local++; Sounds.pop(); Model.run(sound = false, done = if (local == goal) "Bugünkü su tamam" else null) { Api.post("/water", JSONObject().put("delta", 1)) }
                        }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                            Icon(Icons.Filled.WaterDrop, null, tint = Color.White, modifier = Modifier.size(16.dp)); Spacer(Modifier.width(4.dp)); T("Bir bardak", 12, FontWeight.Bold, Color.White)
                        }
                    }
                }
                // o
                Column {
                    T("${nameOf(partner)} · $theirs/$goal bardak", 12, FontWeight.Bold, Color(0xFFF2C9D3))
                    Spacer(Modifier.height(4.dp)); Cups(theirs, goal, 11.dp)
                    Spacer(Modifier.height(6.dp))
                    Row(Modifier.fillMaxWidth().height(36.dp).clip(RoundedCornerShape(50)).background(if (behind) C.burg else Color.White.copy(alpha = 0.12f)).tap("su.hatirlat") {
                        Model.run(done = "${dativeOf(partner)} su hatırlatması gitti") { Api.post("/water/nudge") }
                    }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.Center) {
                        Icon(Icons.Filled.NotificationsActive, null, tint = Color.White, modifier = Modifier.size(15.dp)); Spacer(Modifier.width(4.dp))
                        T(if (behind) "Geride, hatırlat" else "Hatırlat", 12, FontWeight.Bold, Color.White)
                    }
                }
            }
        }
        // kenardaki sekme: iki küçük şişe
        Column(Modifier.clip(RoundedCornerShape(topStart = 16.dp, bottomStart = 16.dp)).background(if (open) C.ink else Color.White)
            .border(1.5.dp, if (open) C.ink else C.line, RoundedCornerShape(topStart = 16.dp, bottomStart = 16.dp))
            .tap("su.ac") { open = !open }.padding(horizontal = 6.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(Icons.Filled.WaterDrop, null, tint = Color(0xFF4E9AD6), modifier = Modifier.size(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
                Bottle(local, goal, C.of(me)); Bottle(theirs, goal, C.of(partner), alert = behind)
            }
            T("$local·$theirs", 9, FontWeight.ExtraBold, if (open) Color.White else C.ink)
        }
    }
}

@Composable private fun Bottle(n: Int, goal: Int, c: Color, alert: Boolean = false) {
    val f = (n.toFloat() / goal).coerceIn(0f, 1f)
    Box(Modifier.width(10.dp).height(46.dp).clip(RoundedCornerShape(5.dp)).background(Color(0xFFE3EEF8)).border(1.dp, if (alert) C.burg else Color(0xFFBFD3E6), RoundedCornerShape(5.dp)),
        contentAlignment = Alignment.BottomCenter) {
        Box(Modifier.fillMaxWidth().fillMaxHeight(f).background(Color(0xFF4E9AD6)))
        Box(Modifier.align(Alignment.TopCenter).fillMaxWidth().height(3.dp).background(c))
    }
}

@Composable private fun Cups(n: Int, goal: Int, size: Dp) {
    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        repeat(goal) { i -> Box(Modifier.size(size, size * 1.3f).clip(RoundedCornerShape(bottomStart = 3.dp, bottomEnd = 3.dp)).background(if (i < n) Color(0xFF4E9AD6) else Color.White.copy(alpha = 0.15f))) }
    }
}
