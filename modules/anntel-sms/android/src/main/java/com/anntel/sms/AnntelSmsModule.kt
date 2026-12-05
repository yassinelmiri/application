package com.anntel.sms

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Connection-only native module. SMS permissions and SMS sending are intentionally absent. */
class AnntelSmsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AnntelSms")
  }
}
