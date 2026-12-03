package com.anntel.sms

import android.Manifest
import android.content.pm.PackageManager
import android.telephony.SmsManager
import androidx.core.content.ContextCompat
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AnntelSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AnntelSms")
    AsyncFunction("requestPermissionAsync") { promise: Promise ->
      Permissions.askForPermissionsWithPermissionsManager(appContext.permissions, promise, Manifest.permission.SEND_SMS)
    }
    AsyncFunction("sendSmsAsync") { phoneNumber: String, message: String ->
      val context = appContext.reactContext ?: throw Exception("Android context unavailable")
      if (ContextCompat.checkSelfPermission(context, Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw SecurityException("SEND_SMS permission has not been granted")
      }
      require(phoneNumber.matches(Regex("^\\+[1-9][0-9]{7,14}$"))) { "Phone number must be E.164 format" }
      require(message.isNotBlank()) { "SMS message cannot be empty" }
      require(message.length <= 4000) { "SMS message is too long" }
      val manager = if (android.os.Build.VERSION.SDK_INT >= 31) context.getSystemService(SmsManager::class.java) else {
        @Suppress("DEPRECATION")
        SmsManager.getDefault()
      } ?: throw Exception("SMS service unavailable")
      val parts = manager.divideMessage(message)
      if (parts.size == 1) manager.sendTextMessage(phoneNumber, null, message, null, null)
      else manager.sendMultipartTextMessage(phoneNumber, null, parts, null, null)
      "submitted_to_android_sms_service"
    }
  }
}
