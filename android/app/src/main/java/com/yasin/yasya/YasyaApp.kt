package com.yasin.yasya

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ContentResolver
import android.media.AudioAttributes
import android.media.SoundPool
import android.net.Uri
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner

class YasyaApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Store.init(this)
        YasyaWidgets.appContext = this
        Sounds.init(this)
        Tracker.init(this)
        createChannel()
        ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onStart(owner: LifecycleOwner) { Tracker.sessionBegan() }
            override fun onStop(owner: LifecycleOwner) { Tracker.sessionEnded(); LocationSync.stop(this@YasyaApp) }
        })
    }

    private fun createChannel() {
        val nm = getSystemService(NotificationManager::class.java)
        val sound = Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://$packageName/${R.raw.yasya}")
        val ch = NotificationChannel(CHANNEL, "Yasya", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Dürtmeler, haberler, anılar"
            setSound(sound, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 60, 80, 60)
        }
        nm.createNotificationChannel(ch)
    }

    companion object { const val CHANNEL = "yasya_v1" }
}

/** Dokunma ve dürtme sesleri */
object Sounds {
    private var pool: SoundPool? = null
    private var tik = 0; private var pop = 0; private var chime = 0
    fun init(app: Application) {
        val p = SoundPool.Builder().setMaxStreams(3)
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            .build()
        tik = p.load(app, R.raw.tik, 1); pop = p.load(app, R.raw.pop, 1); chime = p.load(app, R.raw.yasya, 1)
        pool = p
    }
    private fun play(id: Int, vol: Float = 0.7f) { if (Store.sounds) pool?.play(id, vol, vol, 1, 0, 1f) }
    fun tap() = play(tik, 0.5f)
    fun pop() = play(pop, 0.8f)
    fun chime() = play(chime, 0.8f)
}
