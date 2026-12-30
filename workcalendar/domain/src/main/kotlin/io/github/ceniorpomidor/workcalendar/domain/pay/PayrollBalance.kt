package io.github.ceniorpomidor.workcalendar.domain.pay

import io.github.ceniorpomidor.workcalendar.domain.model.Money
import io.github.ceniorpomidor.workcalendar.domain.model.Payment
import io.github.ceniorpomidor.workcalendar.domain.model.PaymentType
import io.github.ceniorpomidor.workcalendar.domain.model.sumOfMoney
import java.time.YearMonth

/** The work month can differ from the date money reached the bank account. */
val Payment.payrollMonth: YearMonth?
    get() {
        if (absenceId != null || type == PaymentType.VACATION_PAY || type == PaymentType.SICK_PAY) return null
        val key = payoutKey
        if (key != null && (key.startsWith("vacation:") || key.startsWith("absence:"))) return null
        return key?.let { PayoutInstance.parseKey(it)?.second } ?: YearMonth.from(periodStart ?: periodEnd ?: date)
    }

/** Work pay only. Vacation and sick leave have their own accruals and settlement records. */
class PayrollBalance(summary: PeriodSummary, payments: List<Payment>) {
    private val month = YearMonth.from(summary.range.start)
    val receipts = payments.filter { it.payrollMonth == month }
    val received = receipts.sumOfMoney { it.amount }
    val earned = if (summary.confirmedWithoutRate) null else summary.confirmedEarnings + summary.bonuses - summary.deductions
    val remaining = earned?.let { (it - received).coerceAtLeast(Money.ZERO) }
    val excess = earned?.let { (received - it.coerceAtLeast(Money.ZERO)).coerceAtLeast(Money.ZERO) }
    val forecastRemaining = summary.payrollForecast?.let { (it - received).coerceAtLeast(Money.ZERO) }
}
