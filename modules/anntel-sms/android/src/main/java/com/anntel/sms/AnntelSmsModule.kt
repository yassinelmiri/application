package com.anntel.sms

import android.Manifest
import android.content.pm.PackageManager
import android.telephony.SmsManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AnntelSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AnntelSms")

    AsyncFunction("sendSms") { phoneNumber: String, message: String ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("Contexte Android indisponible")

      if (context.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException("Permission SEND_SMS non accordée")
      }
      if (phoneNumber.isBlank() || message.isBlank()) {
        throw IllegalArgumentException("Numéro ou message vide")
      }

      val smsManager = SmsManager.getDefault()
      val parts = smsManager.divideMessage(message)
      if (parts.size > 1) {
        smsManager.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
      } else {
        smsManager.sendTextMessage(phoneNumber, null, message, null, null)
      }
    }
  }
}
