package io.github.ceniorpomidor.workcalendar.domain

import io.github.ceniorpomidor.workcalendar.domain.TestData.date
import io.github.ceniorpomidor.workcalendar.domain.TestData.dateTime
import io.github.ceniorpomidor.workcalendar.domain.model.AccrualType
import io.github.ceniorpomidor.workcalendar.domain.model.ManualAccrual
import io.github.ceniorpomidor.workcalendar.domain.model.Money
import io.github.ceniorpomidor.workcalendar.domain.model.Payment
import io.github.ceniorpomidor.workcalendar.domain.model.PaymentType
import io.github.ceniorpomidor.workcalendar.domain.model.RateTable
import io.github.ceniorpomidor.workcalendar.domain.model.ShiftStatus
import io.github.ceniorpomidor.workcalendar.domain.pay.PayrollBalance
import io.github.ceniorpomidor.workcalendar.domain.pay.SummaryCalculator
import io.github.ceniorpomidor.workcalendar.domain.time.DateRange
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.time.YearMonth

class PayrollBalanceTest {
    private val range = DateRange.month(YearMonth.of(2026, 12))
    private val now = dateTime("2026-12-20T12:00")
    private val worked = TestData.shift(1, "2026-12-01", status = ShiftStatus.CONFIRMED, worked = 480)
    private val planned = TestData.shift(2, "2026-12-28")
    private val summary = SummaryCalculator(TestData.payCalculator()).summarize(
        range, listOf(worked, planned), emptyList(), emptyList(), now,
    )
    private val advance = Payment(
        type = PaymentType.ADVANCE, amount = Money.ofRubles(900), date = date("2026-12-18"),
        expectedAmount = Money.ofRubles(2400), payoutKey = "payout:1:2026-12",
    )

    @Test
    fun `partial salary does not close the debt and unconfirmed shifts only affect the forecast`() {
        val salary = Payment(
            type = PaymentType.SALARY, amount = Money(100_055), date = date("2027-01-10"), payoutKey = "payout:2:2026-12",
        )
        val balance = PayrollBalance(summary, listOf(advance, salary))
        assertEquals(Money.ofRubles(2400), balance.earned)
        assertEquals(Money(190_055), balance.received)
        assertEquals(Money(49_945), balance.remaining)
        assertEquals(Money(289_945), balance.forecastRemaining)
    }

    @Test
    fun `manual receipts use work month before bank date and exclude separate benefits`() {
        val other = Payment(type = PaymentType.OTHER, amount = Money.ofRubles(200), date = date("2026-12-17"))
        val early = other.copy(date = date("2026-11-30"), periodStart = range.start, periodEnd = range.endInclusive)
        val receipts = listOf(
            advance, other, early, other.copy(type = PaymentType.BONUS),
            other.copy(date = date("2027-01-01")), other.copy(absenceId = 7),
            other.copy(type = PaymentType.SICK_PAY), other.copy(type = PaymentType.VACATION_PAY),
            other.copy(payoutKey = "payout:2:2026-11"), other.copy(periodStart = date("2026-11-01")),
        )
        val balance = PayrollBalance(summary, receipts)
        assertEquals(Money.ofRubles(1500), balance.received)
        assertEquals(Money.ofRubles(900), balance.remaining)
    }

    @Test
    fun `payments are not accruals and corrections change what is owed`() {
        val bonus = ManualAccrual(date = range.start, type = AccrualType.BONUS, title = "Премия", amount = Money.ofRubles(500))
        val tax = bonus.copy(type = AccrualType.TAX, title = "Налог", amount = Money.ofRubles(200))
        val adjusted = SummaryCalculator(TestData.payCalculator()).summarize(
            range, listOf(worked), emptyList(), listOf(bonus, tax), now,
        )
        val edited = advance.copy(amount = Money.ofRubles(3000))
        assertEquals(Money.ofRubles(1800), PayrollBalance(adjusted, listOf(advance)).remaining)
        assertEquals(Money.ZERO, PayrollBalance(adjusted, listOf(edited)).remaining)
        assertEquals(Money.ofRubles(300), PayrollBalance(adjusted, listOf(edited)).excess)
        assertEquals(Money.ofRubles(2700), PayrollBalance(adjusted, emptyList()).remaining)
    }

    @Test
    fun `missing rates never turn unknown pay into a zero balance`() {
        val calc = SummaryCalculator(TestData.payCalculator(RateTable(emptyList())))
        val unknown = calc.summarize(range, listOf(worked), emptyList(), emptyList(), now)
        assertNull(PayrollBalance(unknown, listOf(advance)).remaining)
        val snapshot = worked.copy(pay = TestData.payCalculator().calculate(worked, 480))
        val mixed = calc.summarize(range, listOf(snapshot, planned), emptyList(), emptyList(), now)
        val balance = PayrollBalance(mixed, listOf(advance))
        assertEquals(Money.ofRubles(1500), balance.remaining)
        assertNull(balance.forecastRemaining)
    }
}
