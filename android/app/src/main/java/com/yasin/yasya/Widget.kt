package com.yasin.yasya

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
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
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import org.json.JSONObject

/** Ana ekran widget'ı: gün sayacı, onun durumu, dört dürtme düğmesi */
class YasyaWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        Store.init(context)
        val s = Store.lastSummary?.let { runCatching { JSONObject(it) }.getOrNull() }
        provideContent { Content(context, s) }
    }

    @Composable private fun Content(context: Context, s: JSONObject?) {
        val ink = ColorProvider(Color(0xFF2E2420)); val burg = ColorProvider(Color(0xFF8E2B45)); val mute = ColorProvider(Color(0xFF6B5D52))
        val partner = Store.partner
        val st = s?.o("status")?.o("partner")
        val last = s?.o("poke")?.o("lastIn")?.str("text")
        Column(GlanceModifier.fillMaxSize().background(Color(0xFFF6F3EA)).cornerRadius(22.dp).padding(12.dp)
            .clickable(actionStartActivity(Intent(Intent.ACTION_VIEW, Uri.parse("yasya://ana")).setPackage(context.packageName)))) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(daysTogether().toString(), style = TextStyle(fontSize = 34.sp, fontWeight = FontWeight.Bold, color = burg))
                Spacer(GlanceModifier.width(8.dp))
                Column {
                    Text("gündür birlikte", style = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.Bold, color = ink))
                    Text(if (st != null && st.optBoolean("fresh")) statusLine(st) else (last ?: "${nameOf(partner)} sessiz"), style = TextStyle(fontSize = 11.sp, color = mute), maxLines = 1)
                }
            }
            Spacer(GlanceModifier.height(8.dp))
            Row(GlanceModifier.fillMaxWidth()) {
                listOf("durt" to "Dürt", "op" to "Öp", "ozledim" to "Özledim", "seviyorum" to "Seviyorum").forEachIndexed { i, (k, t) ->
                    if (i > 0) Spacer(GlanceModifier.width(6.dp))
                    Box(GlanceModifier.defaultWeight().height(38.dp).cornerRadius(19.dp).background(if (k == "durt") Color(0xFF4F7A4A) else Color.White)
                        .clickable(actionRunCallback<PokeAction>(actionParametersOf(PokeAction.KIND to k))), contentAlignment = Alignment.Center) {
                        Text(t, style = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = if (k == "durt") ColorProvider(Color.White) else ink), maxLines = 1)
                    }
                }
            }
        }
    }

    companion object {
        suspend fun updateAll(c: Context? = null) { (c ?: appContext)?.let { runCatching { YasyaWidget().updateAll(it) } } }
        var appContext: Context? = null
    }
}

class YasyaWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = YasyaWidget()
}

class PokeAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        Store.init(context)
        val k = parameters[KIND] ?: return
        runCatching { Api.poke(k); Sounds.pop() }
        runCatching { Api.summary() }
        YasyaWidget().updateAll(context)
    }
    companion object { val KIND = ActionParameters.Key<String>("kind") }
}
