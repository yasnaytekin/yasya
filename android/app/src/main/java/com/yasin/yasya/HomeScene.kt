package com.yasin.yasya

import android.annotation.SuppressLint
import android.graphics.Color as AColor
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.unit.dp

/**
 * Ana sayfadaki salon: arka plan + koltuk + iki kedi, hareketli (sunucunun SVG'si, CSS animasyonlarıyla).
 * Kediye dokununca zıplar ve tık sesi gelir. sofa/bg verilirse önizleme gösterir.
 */
@Composable fun HomeScene(modifier: Modifier = Modifier, sofa: String? = null, bg: String? = null) {
    val s = Model.summary
    // sahne yalnız kediler ya da salon değişince yeniden yüklensin
    val key = listOf(s?.o("home")?.toString(), s?.o("cats")?.toString(), sofa, bg).joinToString("|")
    var svg by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(key) {
        val q = listOfNotNull(sofa?.let { "sofa=$it" }, bg?.let { "bg=$it" }).joinToString("&")
        runCatching { Api.svg("/home/scene.svg" + if (q.isEmpty()) "" else "?$q") }
            .onSuccess { if (it.contains("<svg")) { svg = it; err = null } else err = "Salon boş geldi" }
            .onFailure { err = "Salon yüklenemedi: ${it.message}" }
    }
    androidx.compose.foundation.layout.Box(modifier) {
        AndroidView(
            factory = { ctx -> sceneWebView(ctx) },
            update = { w ->
                val html = svg
                if (html != null && w.tag != html) { w.tag = html; w.loadDataWithBaseURL("https://yasya.local/", sceneHtml(html), "text/html", "utf-8", null) }
            },
            modifier = Modifier.matchParentSize(),
        )
        if (svg == null) err?.let {
            T(it, 11, androidx.compose.ui.text.font.FontWeight.SemiBold, C.mute,
                Modifier.align(androidx.compose.ui.Alignment.Center).padding(16.dp))
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
private fun sceneWebView(ctx: android.content.Context) = WebView(ctx).apply {
    layoutParams = android.view.ViewGroup.LayoutParams(android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT)
    setBackgroundColor(AColor.TRANSPARENT)
    isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
    overScrollMode = View.OVER_SCROLL_NEVER
    settings.javaScriptEnabled = true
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
