package com.anntel.sms

import android.Manifest
import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

class AnntelSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AnntelSms")

    AsyncFunction("requestPermissionAsync") { promise: Promise ->
      Permissions.askForPermissionsWithPermissionsManager(
        appContext.permissions,
        promise,
        Manifest.permission.SEND_SMS
      )
    }

    AsyncFunction("requestNotificationPermissionAsync") { promise: Promise ->
      if (android.os.Build.VERSION.SDK_INT < 33) {
        promise.resolve(mapOf("granted" to true))
      } else {
        Permissions.askForPermissionsWithPermissionsManager(
          appContext.permissions,
          promise,
          "android.permission.POST_NOTIFICATIONS"
        )
      }
    }

    AsyncFunction("startQueueServiceAsync") {
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      val intent = Intent(context, AnntelQueueService::class.java).setAction(AnntelQueueService.ACTION_START)
      if (android.os.Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent) else context.startService(intent)
    }

    AsyncFunction("stopQueueServiceAsync") {
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      context.stopService(Intent(context, AnntelQueueService::class.java))
    }

    AsyncFunction("sendSmsAsync") { phoneNumber: String, message: String, promise: Promise ->
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      if (ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException("SEND_SMS permission has not been granted")
      }
      require(phoneNumber.matches(Regex("^\\+[1-9][0-9]{7,14}$"))) { "Phone number must be E.164 format" }
      require(message.isNotBlank()) { "SMS message cannot be empty" }
      require(message.length <= 4000) { "SMS message is too long" }

      val manager = if (android.os.Build.VERSION.SDK_INT >= 31) {
        context.getSystemService(SmsManager::class.java)
      } else {
        @Suppress("DEPRECATION")
        SmsManager.getDefault()
      } ?: throw Exception("SMS service unavailable")

      val parts = manager.divideMessage(message)
      require(parts.isNotEmpty()) { "SMS message produced no parts" }

      val action = context.packageName + ".ANNTEL_SMS_SENT." + UUID.randomUUID().toString()
      val handler = Handler(Looper.getMainLooper())
      var completedParts = 0
      var finished = false

      lateinit var receiver: BroadcastReceiver
      val timeout = Runnable {
        if (!finished) {
          finished = true
          try { context.unregisterReceiver(receiver) } catch (_: Exception) {}
          promise.reject("E_SMS_TIMEOUT", "Android did not return an SMS send result in time", null)
        }
      }

      receiver = object : BroadcastReceiver() {
        override fun onReceive(receiveContext: Context?, intent: Intent?) {
          if (finished) return
          if (resultCode != Activity.RESULT_OK) {
            finished = true
            handler.removeCallbacks(timeout)
            try { context.unregisterReceiver(this) } catch (_: Exception) {}
            promise.reject("E_SMS_SEND_FAILED", "Android or the mobile network rejected an SMS part (result $resultCode)", null)
            return
          }

          completedParts += 1
          if (completedParts == parts.size) {
            finished = true
            handler.removeCallbacks(timeout)
            try { context.unregisterReceiver(this) } catch (_: Exception) {}
            promise.resolve("sent_to_network")
          }
        }
      }

      ContextCompat.registerReceiver(context, receiver, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED)
      handler.postDelayed(timeout, 60_000)

      val sentIntents = ArrayList<PendingIntent>(parts.size)
      parts.forEachIndexed { index, _ ->
        val callbackIntent = Intent(action)
          .setPackage(context.packageName)
          .putExtra("partIndex", index)
        val requestCode = (System.currentTimeMillis().toInt() and 0x00FFFFFF) + index
        sentIntents.add(
          PendingIntent.getBroadcast(
            context,
            requestCode,
            callbackIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
          )
        )
      }

      try {
        if (parts.size == 1) {
          manager.sendTextMessage(phoneNumber, null, parts[0], sentIntents[0], null)
        } else {
          manager.sendMultipartTextMessage(phoneNumber, null, parts, sentIntents, null)
        }
      } catch (error: Exception) {
        if (!finished) {
          finished = true
          handler.removeCallbacks(timeout)
          try { context.unregisterReceiver(receiver) } catch (_: Exception) {}
        }
        throw error
      }
    }
  }
}
