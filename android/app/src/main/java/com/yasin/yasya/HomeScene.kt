package com.yasin.yasya

import android.annotation.SuppressLint
import android.graphics.Color as AColor
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

/**
 * Ana sayfadaki salon: arka plan + koltuk + iki kedi, hareketli (sunucunun SVG'si, CSS animasyonlarıyla).
 * Kediye dokununca zıplar ve tık sesi gelir. sofa/bg verilirse önizleme gösterir.
 */
@Composable fun HomeScene(modifier: Modifier = Modifier, sofa: String? = null, bg: String? = null) {
    val s = Model.summary
    // sahne yalnız kediler ya da salon değişince yeniden yüklensin
    val key = listOf(s?.o("home")?.toString(), s?.o("cats")?.toString(), sofa, bg).joinToString("|")
    var svg by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(key) {
        val q = listOfNotNull(sofa?.let { "sofa=$it" }, bg?.let { "bg=$it" }).joinToString("&")
        runCatching { Api.svg("/home/scene.svg" + if (q.isEmpty()) "" else "?$q") }.getOrNull()?.takeIf { it.contains("<svg") }?.let { svg = it }
    }
    AndroidView(
        factory = { ctx -> sceneWebView(ctx) },
        update = { w ->
            val html = svg ?: return@AndroidView
            if (w.tag != html) { w.tag = html; w.loadDataWithBaseURL(null, sceneHtml(html), "text/html", "utf-8", null) }
        },
        modifier = modifier,
    )
}

@SuppressLint("SetJavaScriptEnabled")
private fun sceneWebView(ctx: android.content.Context) = WebView(ctx).apply {
    setBackgroundColor(AColor.TRANSPARENT)
    setLayerType(View.LAYER_TYPE_HARDWARE, null)
    isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
    overScrollMode = View.OVER_SCROLL_NEVER
    settings.javaScriptEnabled = true
    settings.loadWithOverviewMode = true
    settings.useWideViewPort = false
    settings.setSupportZoom(false)
    if (android.os.Build.VERSION.SDK_INT >= 29) runCatching { settings.forceDark = android.webkit.WebSettings.FORCE_DARK_OFF }
    if (android.os.Build.VERSION.SDK_INT >= 33) runCatching { settings.isAlgorithmicDarkeningAllowed = false }
    addJavascriptInterface(object {
        @JavascriptInterface fun tap(user: String) { post { Sounds.tap(); Tracker.tap("salon.kedi.$user") } }
    }, "Yasya")
}

private fun sceneHtml(svg: String) = """
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}svg{width:100%;height:100%;display:block}</style></head>
<body>$svg<script>
document.querySelectorAll('.catslot').forEach(function(g){g.addEventListener('click',function(){
  g.classList.remove('hop'); void g.getBoundingClientRect(); g.classList.add('hop');
  setTimeout(function(){g.classList.remove('hop')},750);
  try{Yasya.tap(g.getAttribute('data-user')||'')}catch(e){}
})});
</script></body></html>
"""
