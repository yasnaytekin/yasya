package com.yasin.yasya

import android.app.PendingIntent
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/** FCM: sunucu hep veri mesajı yollar; bildirimi biz çizeriz (kendi sesimizle) ve widget'ı yenileriz */
class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Store.init(this)
        if (Store.paired) CoroutineScope(Dispatchers.IO).launch { runCatching { Api.device(token) } }
    }

    override fun onMessageReceived(msg: RemoteMessage) {
        Store.init(this)
        val d = msg.data
        val title = d["title"].orEmpty()
        val body = d["body"].orEmpty()
        CoroutineScope(Dispatchers.IO).launch {
            if (d["refresh"] == "1") runCatching { Api.summary() }
            runCatching { YasyaWidget.updateAll(this@PushService) }
        }
        if (title.isBlank()) return
        val open = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("open", when (d["type"]) { "photo" -> "foto"; "food" -> "yemek"; "place", "location" -> "harita"; "memory" -> "anilar"; else -> "ana" })
        }
        val pi = PendingIntent.getActivity(this, title.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = NotificationCompat.Builder(this, YasyaApp.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setColor(0xFF8E2B45.toInt())
            .setContentTitle(title).setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true).setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .apply { if (d["sound"] == "0") setSilent(true) }
            .build()
        runCatching { NotificationManagerCompat.from(this).notify((System.currentTimeMillis() % 100000).toInt(), n) }
    }

    companion object {
        fun register() {
            if (!BuildConfig.FIREBASE) return
            runCatching {
                FirebaseMessaging.getInstance().token.addOnSuccessListener { t ->
                    CoroutineScope(Dispatchers.IO).launch { runCatching { Api.device(t) } }
                }
            }
        }
    }
}
