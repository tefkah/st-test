package expo.modules.epd

import android.util.Log
import com.onyx.android.sdk.api.device.epd.EpdController
import com.onyx.android.sdk.api.device.epd.UpdateMode
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.lsposed.hiddenapibypass.HiddenApiBypass

private const val TAG = "EpdModule"

class EpdModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("Epd")

        AsyncFunction("enterFastMode") {
            try {
                HiddenApiBypass.addHiddenApiExemptions("")
                EpdController.clearAppScopeUpdate()
                EpdController.applyAppScopeUpdate(TAG, true, true, UpdateMode.DU_QUALITY, Int.MAX_VALUE)
            } catch (e: Throwable) {
                Log.e(TAG, "enterFastMode failed: ${e::class.java.name}: ${e.message}", e)
            }
        }.runOnQueue(Queues.MAIN)

        AsyncFunction("enterReaderMode") {
            try {
                HiddenApiBypass.addHiddenApiExemptions("")
                EpdController.clearAppScopeUpdate()
                EpdController.applyAppScopeUpdate(TAG, true, true, UpdateMode.REGAL_PLUS, Int.MAX_VALUE)
            } catch (e: Throwable) {
                Log.e(TAG, "enterReaderMode failed: ${e::class.java.name}: ${e.message}", e)
            }
        }.runOnQueue(Queues.MAIN)

        AsyncFunction("triggerScreenClear") {
            try {
                HiddenApiBypass.addHiddenApiExemptions("")
                EpdController.repaintEveryThing(UpdateMode.DEEP_GC)
            } catch (e: Throwable) {
                Log.e(TAG, "triggerScreenClear failed: ${e::class.java.name}: ${e.message}", e)
            }
        }.runOnQueue(Queues.MAIN)
    }
}
