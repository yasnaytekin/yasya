package com.yasin.yasya

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

/** Ekran süreleri, oturumlar ve dokunuşlar: biriktirip /activity'e toplu yollar */
object Tracker {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var queue = JSONArray()
    private var sessionStart: Long? = null
    private lateinit var ctx: Context

    fun init(c: Context) {
        ctx = c
        queue = runCatching { JSONArray(Store.prefs.getString("events", "[]")) }.getOrDefault(JSONArray())
    }

    @Synchronized private fun add(e: JSONObject) {
        e.put("at", Instant.now().toString())
        queue.put(e)
        while (queue.length() > 500) queue.remove(0)
        Store.prefs.edit().putString("events", queue.toString()).apply()
        if (queue.length() >= 20) flush()
    }
    fun screen(name: String, ms: Long) { if (ms > 500) add(JSONObject().put("kind", "screen").put("name", name).put("ms", ms)) }
    fun tap(name: String) = add(JSONObject().put("kind", "tap").put("name", name))
    fun widget(name: String) = add(JSONObject().put("kind", "widget").put("name", name))
    fun sessionBegan() { if (sessionStart == null) { sessionStart = System.currentTimeMillis(); add(JSONObject().put("kind", "open")) } }
    fun sessionEnded() {
        sessionStart?.let { add(JSONObject().put("kind", "session").put("ms", System.currentTimeMillis() - it)) }
        sessionStart = null
        flush()
    }

    @Synchronized fun flush() {
        if (queue.length() == 0 || !Store.paired) return
        val batch = queue
        queue = JSONArray(); Store.prefs.edit().putString("events", "[]").apply()
        scope.launch {
            runCatching { Api.post("/activity", JSONObject().put("platform", "android").put("events", batch)) }
                .onFailure { synchronized(this@Tracker) { for (i in 0 until batch.length()) queue.put(batch.get(i)); Store.prefs.edit().putString("events", queue.toString()).apply() } }
        }
    }
}
