package com.anntel.sms

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SmsManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AnntelSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AnntelSms")
    AsyncFunction("sendSms") { phoneNumber: String, message: String ->
      val context = appContext.reactContext ?: throw IllegalStateException("Contexte Android indisponible")
      if (context.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) throw SecurityException("Permission SEND_SMS non accordée")
      if (phoneNumber.isBlank() || message.isBlank()) throw IllegalArgumentException("Numéro ou message vide")
      val manager = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) context.getSystemService(SmsManager::class.java) else SmsManager.getDefault()
      val parts = manager.divideMessage(message)
      if (parts.size > 1) manager.sendMultipartTextMessage(phoneNumber, null, parts, null, null) else manager.sendTextMessage(phoneNumber, null, message, null, null)
    }
    AsyncFunction("startBackgroundGateway") { apiUrl: String, deviceId: String, token: String ->
      val context = appContext.reactContext ?: throw IllegalStateException("Contexte Android indisponible")
      if (context.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) throw SecurityException("Permission SEND_SMS non accordée")
      val intent = Intent(context, SmsGatewayService::class.java).apply {
        putExtra(SmsGatewayService.EXTRA_API_URL, apiUrl)
        putExtra(SmsGatewayService.EXTRA_DEVICE_ID, deviceId)
        putExtra(SmsGatewayService.EXTRA_TOKEN, token)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent) else context.startService(intent)
    }
    AsyncFunction("stopBackgroundGateway") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      context.stopService(Intent(context, SmsGatewayService::class.java))
    }
  }
}