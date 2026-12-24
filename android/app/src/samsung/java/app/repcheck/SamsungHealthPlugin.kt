package app.repcheck

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.samsung.android.sdk.health.data.HealthDataService
import com.samsung.android.sdk.health.data.HealthDataStore
import com.samsung.android.sdk.health.data.permission.AccessType
import com.samsung.android.sdk.health.data.permission.Permission
import com.samsung.android.sdk.health.data.request.DataType
import com.samsung.android.sdk.health.data.request.DataTypes
import com.samsung.android.sdk.health.data.request.LocalTimeFilter
import com.samsung.android.sdk.health.data.request.LocalTimeGroup
import com.samsung.android.sdk.health.data.request.LocalTimeGroupUnit
import com.samsung.android.sdk.health.data.request.Ordering
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Reads Samsung Health's own numbers (the sleep score and daily steps the Samsung Health app
 * shows) through the Samsung Health Data SDK. Needs Samsung Health 6.30.2+ and, until RepCheck is a
 * Samsung partner, "Developer Mode (Samsung Health Data SDK)" turned on in Samsung Health.
 */
@CapacitorPlugin(name = "SamsungHealth")
class SamsungHealthPlugin : Plugin() {

    // Anything the SDK throws on its own coroutines is logged, never allowed to kill the app.
    private val guard = CoroutineExceptionHandler { _, e -> CrashLog.write(context, "Samsung Health (coroutine)", e) }
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main + guard)
    private val wanted: Set<Permission> = setOf(
        Permission.of(DataTypes.SLEEP, AccessType.READ),
        Permission.of(DataTypes.STEPS, AccessType.READ),
    )

    private fun store(): HealthDataStore = HealthDataService.getStore(context, scope)

    private fun installed(): Boolean = android.os.Build.VERSION.SDK_INT >= 29 && try {
        context.packageManager.getPackageInfo(SAMSUNG_HEALTH, 0)
        true
    } catch (e: Exception) {
        false
    }

    private fun fail(call: PluginCall, e: Throwable) {
        CrashLog.write(context, "Samsung Health", e)
        call.reject(e.message ?: e.javaClass.simpleName, e.javaClass.simpleName)
    }

    /** The last error the app recorded (a crash or a Samsung Health failure). { text } or { text: null } */
    @PluginMethod
    fun lastError(call: PluginCall) {
        call.resolve(JSObject().put("text", CrashLog.read(context)))
    }

    /** { installed, granted } */
    @PluginMethod
    fun status(call: PluginCall) {
        if (!installed()) {
            call.resolve(JSObject().put("installed", false).put("granted", false))
            return
        }
        scope.launch {
            try {
                val granted = store().getGrantedPermissions(wanted)
                call.resolve(JSObject().put("installed", true).put("granted", granted.containsAll(wanted)))
            } catch (e: Throwable) {
                fail(call, e)
            }
        }
    }

    /** Shows Samsung Health's own permission screen. { granted } */
    @PluginMethod
    fun connect(call: PluginCall) {
        val activity = activity
        if (activity == null || !installed()) {
            call.reject("Samsung Health isn't installed on this phone.", "NOT_INSTALLED")
            return
        }
        scope.launch {
            try {
                val granted = store().requestPermissions(wanted, activity)
                call.resolve(JSObject().put("granted", granted.containsAll(wanted)))
            } catch (e: Throwable) {
                fail(call, e)
            }
        }
    }

    /**
     * The last `days` days: { steps: [{ date, count }], sleepScores: [{ date, score }], nights: [night as Samsung shows it] }.
     * A night's date is the local date it ended on, as RepCheck keys nights.
     */
    @PluginMethod
    fun read(call: PluginCall) {
        val days = (call.getInt("days") ?: 14).coerceIn(1, 60)
        scope.launch {
            try {
                val zone = ZoneId.systemDefault()
                val to = LocalDateTime.now(zone)
                val from = LocalDate.now(zone).minusDays((days - 1).toLong()).atStartOfDay()
                val health = store()

                val stepsRequest = DataType.StepsType.TOTAL.requestBuilder
                    .setLocalTimeFilterWithGroup(LocalTimeFilter.of(from, to), LocalTimeGroup.of(LocalTimeGroupUnit.DAILY, 1))
                    .setOrdering(Ordering.ASC)
                    .build()
                val steps = JSArray()
                for (day in health.aggregateData(stepsRequest).dataList) {
                    val count = day.value ?: continue
                    steps.put(JSObject().put("date", day.startTime.atZone(zone).toLocalDate().toString()).put("count", count))
                }

                val sleepRequest = DataTypes.SLEEP.readDataRequestBuilder
                    .setLocalTimeFilter(LocalTimeFilter.of(from.minusDays(1), to))
                    .setOrdering(Ordering.ASC)
                    .build()
                // One night per wake-up date: the longest sleep, so a nap never stands in for the night.
                val nightsByDate = LinkedHashMap<LocalDate, com.samsung.android.sdk.health.data.data.HealthDataPoint>()
                for (record in health.readData(sleepRequest).dataList) {
                    val end = record.endTime ?: continue
                    val offset = record.zoneOffset
                    val wakeDate = if (offset != null) end.atOffset(offset).toLocalDate() else end.atZone(zone).toLocalDate()
                    val length = record.getValue(DataType.SleepType.DURATION)?.toMinutes() ?: 0L
                    val current = nightsByDate[wakeDate]
                    val currentLength = current?.getValue(DataType.SleepType.DURATION)?.toMinutes() ?: -1L
                    if (length > currentLength) nightsByDate[wakeDate] = record
                }
                val scores = JSArray()
                val nights = JSArray()
                for ((date, record) in nightsByDate) {
                    val score = record.getValue(DataType.SleepType.SLEEP_SCORE)
                    val sessions = record.getValue(DataType.SleepType.SESSIONS) ?: emptyList()
                    var light = 0L; var deep = 0L; var rem = 0L; var awake = 0L
                    for (session in sessions) {
                        for (stage in session.stages ?: emptyList()) {
                            val minutes = java.time.Duration.between(stage.startTime, stage.endTime).toMinutes()
                            when (stage.stage) {
                                DataType.SleepType.StageType.LIGHT -> light += minutes
                                DataType.SleepType.StageType.DEEP -> deep += minutes
                                DataType.SleepType.StageType.REM -> rem += minutes
                                DataType.SleepType.StageType.AWAKE -> awake += minutes
                                else -> {}
                            }
                        }
                    }
                    // Samsung's "Actual sleep time" is light + deep + REM; DURATION only when a record has no stages.
                    val asleep = if (light + deep + rem > 0) light + deep + rem else record.getValue(DataType.SleepType.DURATION)?.toMinutes() ?: 0L
                    val bed = sessions.minOfOrNull { it.startTime } ?: record.startTime
                    val wake = sessions.maxOfOrNull { it.endTime } ?: record.endTime
                    if (score != null) scores.put(JSObject().put("date", date.toString()).put("score", score))
                    if (score == null || bed == null || wake == null) continue
                    nights.put(JSObject()
                        .put("date", date.toString())
                        .put("bedTime", bed.toString())
                        .put("wakeTime", wake.toString())
                        .put("asleepMinutes", asleep)
                        .put("awakeMinutes", awake)
                        .put("lightMinutes", light)
                        .put("deepMinutes", deep)
                        .put("remMinutes", rem)
                        .put("score", score))
                }
                call.resolve(JSObject().put("steps", steps).put("sleepScores", scores).put("nights", nights))
            } catch (e: Throwable) {
                fail(call, e)
            }
        }
    }

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    companion object {
        const val SAMSUNG_HEALTH = "com.sec.android.app.shealth"
    }
}
