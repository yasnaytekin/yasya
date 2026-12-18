package com.yasin.yasya

import android.content.Context
import android.content.SharedPreferences
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** Kalıcı küçük ayarlar (token, kim olduğum, son özet) */
object Store {
    lateinit var prefs: SharedPreferences
    fun init(c: Context) { if (!::prefs.isInitialized) prefs = c.getSharedPreferences("yasya", Context.MODE_PRIVATE) }
    var token: String?
        get() = prefs.getString("token", null)
        set(v) = prefs.edit().putString("token", v).apply()
    var me: String?
        get() = prefs.getString("me", null)
        set(v) = prefs.edit().putString("me", v).apply()
    var lastSummary: String?
        get() = prefs.getString("summary", null)
        set(v) = prefs.edit().putString("summary", v).apply()
    var sounds: Boolean
        get() = prefs.getBoolean("sounds", true)
        set(v) = prefs.edit().putBoolean("sounds", v).apply()
    val paired get() = token != null && me != null
    val partner get() = if (me == "asya") "yasin" else "asya"
    fun reset() { prefs.edit().remove("token").remove("me").remove("summary").apply() }
}

class ApiError(val status: Int, message: String) : Exception(message)

object Api {
    /** Sunucu adresi; widget galerisi (test) başka sunucuya bağlanabilsin diye değiştirilebilir */
    val base: String get() = runCatching { Store.prefs.getString("serverOverride", null) }.getOrNull() ?: BuildConfig.SERVER

    suspend fun raw(method: String, path: String, body: Any? = null, auth: Boolean = true): String = withContext(Dispatchers.IO) {
        val c = URL(base + path).openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = 12000; c.readTimeout = 30000
        c.setRequestProperty("Accept", "application/json")
        if (auth) Store.token?.let { c.setRequestProperty("Authorization", "Bearer $it") }
        if (body != null) {
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            c.outputStream.use { it.write(body.toString().toByteArray()) }
        }
        val code = c.responseCode
        val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
        c.disconnect()
        if (code !in 200..299) {
            val msg = runCatching { JSONObject(text).optString("error", "") }.getOrDefault("").ifBlank { "Sunucu hatası ($code)" }
            throw ApiError(code, msg)
        }
        text
    }
    suspend fun obj(path: String) = JSONObject(raw("GET", path))
    suspend fun arr(path: String) = JSONArray(raw("GET", path))
    suspend fun post(path: String, body: JSONObject = JSONObject()) = raw("POST", path, body)

    /** Kimlik isteyen resimler için adres (sunucu ?t= kabul ediyor) */
    fun image(path: String?): String? {
        if (path == null) return null
        if (path.startsWith("http")) return path
        val t = Store.token ?: return null
        return base + path + (if (path.contains("?")) "&" else "?") + "t=" + URLEncoder.encode(t, "UTF-8")
    }

    suspend fun pair(code: String): JSONObject = JSONObject(raw("POST", "/auth/pair", JSONObject().put("code", code.trim().uppercase()), auth = false))
    suspend fun summary(): JSONObject { val s = raw("GET", "/widgets/summary"); Store.lastSummary = s; return JSONObject(s) }
    suspend fun poke(kind: String) = post("/poke", JSONObject().put("kind", kind))
    suspend fun status(kind: String, text: String?, lat: Double?, lng: Double?) = post("/status", JSONObject().put("kind", kind).apply {
        if (text != null) put("text", text); if (lat != null && lng != null) { put("lat", lat); put("lng", lng) }
    })
    suspend fun food(kind: String, together: Boolean, item: String = "", amount: Double? = null, place: String = "") = post("/food", JSONObject().put("kind", kind).put("together", together).apply {
        if (item.isNotBlank()) put("item", item); if (amount != null && amount > 0) put("amount", amount); if (place.isNotBlank()) put("place", place)
    })
    suspend fun pet(action: String) = post("/pet/$action")
    suspend fun steps(n: Int, day: String) = post("/steps", JSONObject().put("steps", n).put("day", day).put("force", true).put("source", "android"))
    suspend fun location(lat: Double, lng: Double, acc: Float) = post("/location", JSONObject().put("lat", lat).put("lng", lng).put("accuracy", acc.toDouble()))
    suspend fun device(token: String) = post("/devices", JSONObject().put("token", token).put("kind", "fcm"))
    suspend fun svg(path: String) = raw("GET", path)
}

fun JSONObject.str(k: String): String? = if (has(k) && !isNull(k)) optString(k) else null
fun JSONObject.dbl(k: String): Double? = if (has(k) && !isNull(k)) optDouble(k) else null
fun JSONObject.int(k: String): Int? = if (has(k) && !isNull(k)) optInt(k) else null
fun JSONObject.o(k: String): JSONObject? = if (has(k) && !isNull(k)) optJSONObject(k) else null
fun JSONObject.a(k: String): JSONArray = optJSONArray(k) ?: JSONArray()
fun JSONArray.objs(): List<JSONObject> = (0 until length()).mapNotNull { optJSONObject(it) }

fun nameOf(u: String?) = if (u == "asya") "Asya" else "Yasin"
fun dativeOf(u: String?) = if (u == "asya") "Asya'ya" else "Yasin'e"
