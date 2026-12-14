package com.yasin.yasya

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Uygulamanın tek durumu */
object Model {
    var paired by mutableStateOf(false)
    var summary by mutableStateOf<JSONObject?>(null)
    var error by mutableStateOf<String?>(null)
    val scope: CoroutineScope = MainScope()
    val me get() = Store.me ?: "asya"
    val partner get() = Store.partner

    fun load() {
        paired = Store.paired
        summary = Store.lastSummary?.let { runCatching { JSONObject(it) }.getOrNull() }
    }
    suspend fun refresh() {
        if (!Store.paired) return
        runCatching { summary = Api.summary(); error = null }.onFailure { error = it.message }
        CatCache.clear()
        YasyaWidgets.appContext?.let { c ->
            c.cacheDir.listFiles { f -> f.name.startsWith("w-") }?.forEach { it.delete() }   // kedi resimleri değişmiş olabilir
            updateAllWidgets(c)
        }
    }
    /** Arka planda iş yap, bitince özeti yenile */
    fun run(sound: Boolean = true, work: suspend () -> Unit) {
        if (sound) Sounds.tap()
        scope.launch {
            runCatching { work() }.onFailure { error = it.message }
            refresh()
        }
    }
}

enum class Tab(val title: String, val icon: ImageVector) {
    Ana("Ana sayfa", Icons.Filled.Home), Harita("Harita", Icons.Filled.Place), Yemek("Yemek", Icons.Filled.Restaurant),
    Adim("Adım", Icons.Filled.DirectionsWalk), Film("Filmler", Icons.Filled.Movie)
}
enum class Route(val title: String) { Pet("Yavrunun odası"), Ajanda("Ajanda"), Foto("Günün fotoğrafı"), Anilar("Anı kutusu"), Pasaport("Pasaport"), Kulup("Film kulübü") }

class MainActivity : ComponentActivity() {
    private val askPerms = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        if (r[Manifest.permission.ACCESS_FINE_LOCATION] == true || r[Manifest.permission.ACCESS_COARSE_LOCATION] == true) LocationSync.start(this)
        if (r[Manifest.permission.ACTIVITY_RECOGNITION] == true) StepSync.start(this)
    }
    private var deepLink by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Xiaomi'nin uygulamalara zorla uyguladığı karanlık mod renkleri ters çeviriyor: kapat
        if (Build.VERSION.SDK_INT >= 29) window.decorView.isForceDarkAllowed = false
        Model.load()
        deepLink = intent?.data?.host
        setContent { Root(deepLink) { deepLink = null } }
        if (Store.paired) afterPair()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        deepLink = intent.data?.host ?: intent.getStringExtra("open")
    }

    override fun onResume() {
        super.onResume()
        if (Store.paired) lifecycleScope.launch {
            StepSync.push(this@MainActivity)
            LocationSync.start(this@MainActivity)
            Model.refresh()
        }
    }

    fun afterPair() {
        val perms = mutableListOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACTIVITY_RECOGNITION)
        if (Build.VERSION.SDK_INT >= 33) perms += Manifest.permission.POST_NOTIFICATIONS
        askPerms.launch(perms.toTypedArray())
        PushService.register()
    }
}

@Composable
fun Root(deepLink: String?, consumed: () -> Unit) {
    if (!Model.paired) { PairScreen(); return }
    var tab by remember { mutableStateOf(Tab.Ana) }
    val stack = remember { mutableStateListOf<Route>() }
    val go: (Route) -> Unit = { stack.add(it) }

    LaunchedEffect(deepLink) {
        when (deepLink) {
            null -> {}
            "harita" -> tab = Tab.Harita; "yemek" -> tab = Tab.Yemek; "adim" -> tab = Tab.Adim; "film" -> tab = Tab.Film
            "misir" -> go(Route.Pet); "ajanda" -> go(Route.Ajanda); "foto" -> go(Route.Foto); "anilar" -> go(Route.Anilar)
            else -> tab = Tab.Ana
        }
        if (deepLink != null) { Tracker.widget(deepLink); consumed() }
    }
    BackHandler(enabled = stack.isNotEmpty()) { stack.removeAt(stack.lastIndex) }

    Box(Modifier.fillMaxSize().background(C.paper).systemBarsPadding()) {
        val top = stack.lastOrNull()
        if (top != null) {
            Column(Modifier.fillMaxSize()) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    CircleButton(Icons.Filled.ArrowBack, bg = Color.White) { stack.removeAt(stack.lastIndex) }
                }
                Box(Modifier.weight(1f)) {
                    TrackScreen(top.title) {
                        when (top) {
                            Route.Pet -> PetScreen(); Route.Ajanda -> AgendaScreen(); Route.Foto -> PhotoScreen()
                            Route.Anilar -> MemoriesScreen(); Route.Pasaport -> PassportScreen(); Route.Kulup -> ClubScreen()
                        }
                    }
                }
            }
        } else {
            Box(Modifier.fillMaxSize().padding(bottom = 76.dp)) {
                TrackScreen(tab.title) {
                    when (tab) {
                        Tab.Ana -> HomeScreen(go); Tab.Harita -> MapScreen(go); Tab.Yemek -> FoodScreen()
                        Tab.Adim -> StepsScreen(); Tab.Film -> FilmScreen(go)
                    }
                }
            }
            DarkNav(tab, Modifier.align(Alignment.BottomCenter)) { tab = it }
        }
        Model.error?.let { msg ->
            val ctx = androidx.compose.ui.platform.LocalContext.current
            LaunchedEffect(msg) { Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show(); Model.error = null }
        }
    }
}

@Composable fun TrackScreen(name: String, content: @Composable () -> Unit) {
    DisposableEffect(name) {
        val start = System.currentTimeMillis()
        onDispose { Tracker.screen(name, System.currentTimeMillis() - start) }
    }
    content()
}

@Composable fun DarkNav(tab: Tab, modifier: Modifier, select: (Tab) -> Unit) {
    Row(modifier.padding(horizontal = 14.dp, vertical = 8.dp).fillMaxWidth().height(62.dp).clip(RoundedCornerShape(50)).background(C.ink).padding(6.dp),
        horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
        Tab.entries.forEach { t ->
            val on = t == tab
            Column(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(50)).background(if (on) C.leaf else Color.Transparent).tap("sekme.${t.name}") { select(t) },
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Icon(t.icon, null, tint = if (on) Color.White else C.kraft, modifier = Modifier.size(20.dp))
                T(t.title, 10, FontWeight.Bold, if (on) Color.White else C.kraft, maxLines = 1)
            }
        }
    }
}
