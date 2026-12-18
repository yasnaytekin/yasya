package com.yasin.yasya

import android.appwidget.AppWidgetHost
import android.appwidget.AppWidgetManager
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Test ekranı: uygulamanın bütün widget'larını gerçek kodlarıyla, iPhone'daki boyutlarda alt alta çizer.
 * GitHub'daki emülatör bunu açıp ekran görüntüsü alır (android/ci/widget-shots.sh).
 *   adb shell appwidget grantbind --package com.yasin.yasya
 *   adb shell am start -n com.yasin.yasya/.WidgetGalleryActivity --es base http://10.0.2.2:8080 --es token T --es me yasin --ei page 0
 */
class WidgetGalleryActivity : ComponentActivity() {
    private lateinit var host: AppWidgetHost

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        Store.init(this)
        intent.getStringExtra("base")?.let { Store.prefs.edit().putString("serverOverride", it).apply() }
        intent.getStringExtra("token")?.let { Store.token = it }
        intent.getStringExtra("me")?.let { Store.me = it }
        val page = intent.getIntExtra("page", 0)
        val perPage = intent.getIntExtra("per", 3)

        val dm = resources.displayMetrics
        fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), dm).toInt()
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(0xFFDCD3C3.toInt()); setPadding(dp(16), dp(28), dp(16), dp(16)); gravity = Gravity.CENTER_HORIZONTAL }
        setContentView(col)

        val awm = AppWidgetManager.getInstance(this)
        host = AppWidgetHost(this, 4711)
        host.startListening()
        val providers = awm.getInstalledProvidersForPackage(packageName, null).sortedBy { it.provider.className }
        val slice = providers.drop(page * perPage).take(perPage)
        col.addView(TextView(this).apply { text = "Sayfa ${page + 1}/${(providers.size + perPage - 1) / perPage}"; textSize = 12f; setTextColor(0xFF6B5D52.toInt()) })
        for (info in slice) {
            val id = host.allocateAppWidgetId()
            if (!awm.bindAppWidgetIdIfAllowed(id, info.provider)) {
                col.addView(TextView(this).apply { text = "Bağlanamadı: ${info.provider.shortClassName} (appwidget grantbind gerekli)" })
                continue
            }
            // iPhone widget boyutları: küçük 158x158, orta 338x158, büyük 338x354
            val cw = info.targetCellWidth.takeIf { it > 0 } ?: 2; val ch = info.targetCellHeight.takeIf { it > 0 } ?: 2
            val wDp = if (cw >= 4) 338 else 158; val hDp = if (ch >= 4) 354 else 158
            awm.updateAppWidgetOptions(id, Bundle().apply {
                putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, wDp); putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, wDp)
                putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, hDp); putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, hDp)
            })
            col.addView(TextView(this).apply {
                text = "${info.loadLabel(packageManager)}  ·  ${info.provider.shortClassName.removePrefix(".")}  ·  ${wDp}x$hDp"
                textSize = 11f; setTextColor(0xFF2E2420.toInt()); setPadding(0, dp(12), 0, dp(4))
            })
            val v = host.createView(this, id, info).apply { setAppWidget(id, info) }
            col.addView(FrameLayout(this).apply { addView(v, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)) },
                LinearLayout.LayoutParams(dp(wDp), dp(hDp)))
        }
        // örnek veriyi çek, widget'ları yenile
        lifecycleScope.launch {
            runCatching { Api.summary() }
            repeat(3) { updateAllWidgets(this@WidgetGalleryActivity); delay(2500) }
        }
    }

    override fun onDestroy() { runCatching { host.stopListening() }; super.onDestroy() }
}
