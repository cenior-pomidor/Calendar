package io.github.ceniorpomidor.workcalendar.web

import com.sun.net.httpserver.HttpServer
import io.github.ceniorpomidor.workcalendar.domain.backup.BackupCodec
import io.github.ceniorpomidor.workcalendar.domain.model.*
import io.github.ceniorpomidor.workcalendar.domain.pay.*
import io.github.ceniorpomidor.workcalendar.domain.notify.*
import io.github.ceniorpomidor.workcalendar.domain.time.*
import io.github.ceniorpomidor.workcalendar.domain.schedule.ScheduleGenerator
import kotlinx.serialization.json.*
import java.net.InetSocketAddress
import java.time.*
import java.util.concurrent.Executors

private val json = BackupCodec.json
private fun result(request: JsonObject): JsonElement {
    val data = request["data"]?.jsonObject ?: buildJsonObject {}
    val backup = BackupCodec.decode(data.toString())
    val zone = ZoneId.of(data["web"]?.jsonObject?.get("timeZone")?.jsonPrimitive?.content ?: "Europe/Moscow")
    val now = request["now"]?.jsonPrimitive?.content?.let(LocalDateTime::parse) ?: LocalDateTime.now(zone)
    val holidays = HolidayCalendar(backup.holidays, backup.settings.russianHolidays)
    val pay = PayCalculator(RateTable(backup.rates), holidays, zone)
    val summaries = SummaryCalculator(pay)
    val calculator = PayoutCalculator(pay, summaries)
    val month = request["month"]?.jsonPrimitive?.content?.let(YearMonth::parse) ?: YearMonth.from(now)
    return when (request["action"]?.jsonPrimitive?.content ?: "compute") {
        "generate" -> {
            val pattern = json.decodeFromJsonElement(SchedulePattern.serializer(), request.getValue("pattern"))
            val start = LocalDate.parse(request.getValue("start").jsonPrimitive.content)
            val end = LocalDate.parse(request.getValue("end").jsonPrimitive.content)
            require(java.time.temporal.ChronoUnit.DAYS.between(start, end) in 0..3660)
            JsonArray(ScheduleGenerator.generate(pattern, DateRange(start, end), holidays).map {
                json.encodeToJsonElement(Shift.serializer(), Shift(
                    date = it.date, plannedStart = it.start, plannedEnd = it.end, plannedBreakMinutes = it.breakMinutes, title = it.title,
                ))
            })
        }
        "holidays" -> buildJsonObject {
            var day = LocalDate.of(2015, 1, 1)
            while (day.year <= 2040) {
                val weekend = day.dayOfWeek.value >= 6
                if (holidays.holidayName(day) != null || holidays.isNonWorkingDay(day) != weekend) {
                    put(day.toString(), buildJsonObject {
                        put("holiday", holidays.isPublicHoliday(day)); put("off", holidays.isNonWorkingDay(day))
                        holidays.holidayName(day)?.let { put("title", it) }
                    })
                }
                day = day.plusDays(1)
            }
        }
        else -> {
            val summary = summaries.summarize(DateRange.month(month), backup.shifts, backup.absences, backup.accruals, now)
            val payouts = (-2L..2L).flatMap {
                calculator.forMonth(month.plusMonths(it), backup.payoutRules, backup.shifts, backup.accruals, backup.payments, now)
            }
            buildJsonObject {
                put("summary", buildJsonObject {
                    put("plannedMinutes", summary.plannedMinutes); put("workedMinutes", summary.workedMinutes)
                    put("scheduledShifts", summary.scheduledShifts); put("workedShifts", summary.workedShifts)
                    put("confirmedEarnings", summary.confirmedEarnings.kopecks); put("grossAccrued", summary.grossAccrued.kopecks)
                    put("forecastEarnings", summary.forecastEarnings?.kopecks?.let(::JsonPrimitive) ?: JsonNull)
                    put("plannedEarnings", summary.plannedEarnings?.kopecks?.let(::JsonPrimitive) ?: JsonNull)
                    put("bonuses", summary.bonuses.kopecks); put("deductions", summary.deductions.kopecks)
                })
                put("shifts", JsonArray(backup.shifts.map { shift ->
                    buildJsonObject {
                        put("id", shift.id)
                        put("calculated", pay.calculate(shift, shift.workedMinutes ?: shift.plannedPaidMinutes(zone).toInt())
                            ?.let { json.encodeToJsonElement(ShiftPay.serializer(), it) } ?: JsonNull)
                    }
                }))
                put("payouts", JsonArray(payouts.filter { YearMonth.from(it.payDate) == month }.map {
                    buildJsonObject {
                        put("key", it.key); put("date", it.payDate.toString()); put("title", it.title); put("kind", it.rule.kind.name)
                        put("expected", it.expectedNet?.kopecks?.let(::JsonPrimitive) ?: JsonNull)
                        put("received", it.payment?.amount?.kopecks?.let(::JsonPrimitive) ?: JsonNull)
                        put("estimate", (it.amount as? PayoutAmount.Calculated)?.isEstimate ?: false)
                        (it.amount as? PayoutAmount.Insufficient)?.let { amount -> put("reason", amount.reason) }
                    }
                }))
                val absencePayments = backup.absences.filter { it.paymentDate != null }.map {
                    AbsencePayment(it, if (it.type == AbsenceType.SICK) AbsencePayment.Part.SICK_EMPLOYER else AbsencePayment.Part.VACATION,
                        requireNotNull(it.paymentDate), it.amount)
                }
                val delivered = request["delivered"]?.jsonArray?.map { it.jsonPrimitive.content }?.toSet() ?: emptySet()
                val reminders = NotificationPlanner(backup.settings.notifications, zone, backup.settings.currency)
                    .plan(now, now.plusDays(2), backup.shifts, payouts, absencePayments, delivered)
                put("notifications", JsonArray(reminders.map {
                    buildJsonObject {
                        put("key", it.key); put("title", it.title); put("text", it.text)
                        put("at", it.triggerAt.atZone(zone).toInstant().toEpochMilli())
                        put("url", it.shiftId?.let { id -> "/?shift=$id" } ?: it.payoutKey?.let { key -> "/?payout=$key" } ?: "/")
                    }
                }))
            }
        }
    }
}

fun main() {
    val server = HttpServer.create(InetSocketAddress("127.0.0.1", System.getenv("ENGINE_PORT")?.toInt() ?: 3212), 32)
    server.executor = Executors.newFixedThreadPool(2)
    server.createContext("/") { exchange ->
        try {
            val bytes = exchange.requestBody.readNBytes(8 * 1024 * 1024 + 1)
            require(bytes.size <= 8 * 1024 * 1024)
            val response = if (exchange.requestMethod == "GET") """{"ok":true}""" else result(json.parseToJsonElement(bytes.toString(Charsets.UTF_8)).jsonObject).toString()
            val output = response.toByteArray()
            exchange.responseHeaders.set("Content-Type", "application/json; charset=utf-8")
            exchange.sendResponseHeaders(200, output.size.toLong()); exchange.responseBody.use { it.write(output) }
        } catch (e: Exception) {
            val output = buildJsonObject { put("error", e.message ?: "Ошибка расчёта") }.toString().toByteArray()
            exchange.sendResponseHeaders(400, output.size.toLong()); exchange.responseBody.use { it.write(output) }
        } finally { exchange.close() }
    }
    server.start()
    println("Calendar calculation engine ready")
}
