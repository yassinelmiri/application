package com.anntel.sms

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.telephony.SmsManager
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

class SmsGatewayService : Service() {
  @Volatile private var running = false
  private var worker: Thread? = null
  private lateinit var apiUrl: String
  private lateinit var deviceId: String
  private lateinit var token: String
  private val channelId = "anntel_sms_gateway"
  private val activityChannelId = "anntel_sms_activity"
  private val notificationId = 4201
  private var wakeLock: PowerManager.WakeLock? = null

  override fun onCreate() {
    super.onCreate()
    createChannels()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopGateway()
      stopSelf()
      return START_NOT_STICKY
    }
    apiUrl = intent?.getStringExtra(EXTRA_API_URL)?.trimEnd('/')
      ?: return START_NOT_STICKY
    deviceId = intent.getStringExtra(EXTRA_DEVICE_ID) ?: return START_NOT_STICKY
    token = intent.getStringExtra(EXTRA_TOKEN) ?: return START_NOT_STICKY
    startForeground(notificationId, gatewayNotification("Passerelle active · connexion au serveur…"))
    if (wakeLock?.isHeld != true) {
      val power = getSystemService(PowerManager::class.java)
      wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AnntelSms:Gateway").apply { setReferenceCounted(false); acquire() }
    }
    if (!running) {
      running = true
      worker = Thread { runGatewayLoop() }.also { it.name = "AnntelSmsGateway"; it.start() }
    }
    return START_STICKY
  }

  private fun runGatewayLoop() {
    var lastHeartbeat = 0L
    while (running) {
      try {
        val now = System.currentTimeMillis()
        if (now - lastHeartbeat >= 30_000L) {
          request("/api/mobile/heartbeat", JSONObject().put("deviceId", deviceId).put("appVersion", "1.2.0"))
          lastHeartbeat = now
        }
        val response = request("/api/mobile/queue/claim", JSONObject())
        val message = response.optJSONObject("message")
        if (message != null) {
          val id = message.optString("id")
          val number = message.optString("to_number")
          val body = message.optString("body")
          try {
            if (number.isBlank() || body.isBlank()) throw IllegalArgumentException("Numéro ou message vide")
            val manager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) getSystemService(SmsManager::class.java) else SmsManager.getDefault()
            val parts = manager.divideMessage(body)
            if (parts.size > 1) manager.sendMultipartTextMessage(number, null, parts, null, null)
            else manager.sendTextMessage(number, null, body, null, null)
            request("/api/mobile/messages/${URLEncoder.encode(id, "UTF-8")}/status", JSONObject().put("status", "sent"))
            showSmsActivity("SMS transmis", "Message envoyé à $number")
            updateGatewayNotification("Dernier SMS transmis à $number")
          } catch (error: Exception) {
            try {
              request("/api/mobile/messages/${URLEncoder.encode(id, "UTF-8")}/status", JSONObject()
                .put("status", "failed").put("error", (error.message ?: "Échec SMS").take(180)))
            } catch (_: Exception) {}
            updateGatewayNotification("Échec d’envoi · vérifiez la connexion")
          }
        } else {
          updateGatewayNotification("En attente de SMS · vérification automatique")
        }
      } catch (error: Exception) {
        updateGatewayNotification("Connexion indisponible · nouvelle tentative automatique")
      }
      try { Thread.sleep(5_000L) } catch (_: InterruptedException) { break }
    }
  }

  private fun request(path: String, payload: JSONObject): JSONObject {
    val connection = (URL(apiUrl + path).openConnection() as HttpURLConnection)
    try {
      connection.requestMethod = "POST"
      connection.connectTimeout = 12_000
      connection.readTimeout = 12_000
      connection.doOutput = true
      connection.setRequestProperty("Accept", "application/json")
      connection.setRequestProperty("Content-Type", "application/json")
      connection.setRequestProperty("Authorization", "Bearer $token")
      connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
      val code = connection.responseCode
      val stream = if (code in 200..299) connection.inputStream else connection.errorStream
      val body = stream?.bufferedReader()?.use { it.readText() } ?: "{}"
      if (code !in 200..299) throw IllegalStateException("API $code: ${body.take(120)}")
      return if (body.isBlank()) JSONObject() else JSONObject(body)
    } finally { connection.disconnect() }
  }

  private fun createChannels() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(NotificationManager::class.java)
      manager.createNotificationChannel(NotificationChannel(channelId, "Passerelle SMS", NotificationManager.IMPORTANCE_LOW).apply {
        description = "État du traitement SMS en arrière-plan"
        setSound(null, null)
        setShowBadge(false)
      })
      manager.createNotificationChannel(NotificationChannel(activityChannelId, "Activité SMS", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Alerte sonore après transmission d’un SMS"
        enableVibration(true)
      })
    }
  }

  private fun gatewayNotification(message: String): Notification {
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val pending = launch?.let { PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, channelId) else Notification.Builder(this)
    builder.setSmallIcon(android.R.drawable.stat_notify_sync)
      .setContentTitle("G-Marketing · Passerelle SMS")
      .setContentText(message)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
    if (pending != null) builder.setContentIntent(pending)
    return builder.build()
  }

  private fun updateGatewayNotification(message: String) {
    val manager = getSystemService(NotificationManager::class.java)
    manager.notify(notificationId, gatewayNotification(message))
  }

  private fun showSmsActivity(title: String, message: String) {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, activityChannelId) else Notification.Builder(this)
    val notification = builder.setSmallIcon(android.R.drawable.stat_notify_more)
      .setContentTitle(title).setContentText(message).setAutoCancel(true).build()
    getSystemService(NotificationManager::class.java).notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
  }

  private fun stopGateway() {
    running = false
    worker?.interrupt()
    worker = null
    stopForeground(STOP_FOREGROUND_REMOVE)
  }

  override fun onDestroy() {
    stopGateway()
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  companion object {
    const val ACTION_STOP = "com.anntel.sms.STOP_GATEWAY"
    const val EXTRA_API_URL = "api_url"
    const val EXTRA_DEVICE_ID = "device_id"
    const val EXTRA_TOKEN = "access_token"
  }
}