from decimal import Decimal

from django.db.models import F, Sum
from django.db.models.functions import Coalesce

from .models import Invoice, MonthlyReport, Payment


def get_monthly_revenue(month: int, year: int) -> Decimal:
    return Invoice.objects.filter(
        status=Invoice.Status.ISSUED,
        issue_date__month=month,
        issue_date__year=year,
    ).aggregate(total=Coalesce(Sum("total_amount"), Decimal("0.00")))["total"]


def get_monthly_received(month: int, year: int) -> Decimal:
    return Payment.objects.filter(
        payment_date__month=month,
        payment_date__year=year,
    ).aggregate(total=Coalesce(Sum("amount_paid"), Decimal("0.00")))["total"]


def get_outstanding_amount() -> Decimal:
    total_invoiced = Invoice.objects.filter(status=Invoice.Status.ISSUED).aggregate(
        total=Coalesce(Sum("total_amount"), Decimal("0.00"))
    )["total"]
    total_received = Payment.objects.aggregate(
        total=Coalesce(Sum("amount_paid"), Decimal("0.00"))
    )["total"]
    outstanding = total_invoiced - total_received
    return outstanding if outstanding > 0 else Decimal("0.00")


def get_invoices_with_pending_payments():
    return (
        Invoice.objects.filter(status=Invoice.Status.ISSUED)
        .annotate(
            paid_amount=Coalesce(Sum("payments__amount_paid"), Decimal("0.00")),
            outstanding_amount=F("total_amount") - Coalesce(Sum("payments__amount_paid"), Decimal("0.00")),
        )
        .filter(outstanding_amount__gt=Decimal("0.00"))
        .order_by("issue_date", "id")
    )


def generate_monthly_report(month: int, year: int) -> MonthlyReport:
    total_invoiced = get_monthly_revenue(month, year)
    total_received = get_monthly_received(month, year)
    total_outstanding = total_invoiced - total_received
    if total_outstanding < 0:
        total_outstanding = Decimal("0.00")

    report, _ = MonthlyReport.objects.update_or_create(
        month=month,
        year=year,
        defaults={
            "total_invoiced": total_invoiced,
            "total_received": total_received,
            "total_outstanding": total_outstanding,
        },
    )
    return report
