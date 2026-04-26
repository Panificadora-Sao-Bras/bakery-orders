from decimal import Decimal

from django.db import models
from django.db.models import Sum
from django.db.models.functions import Coalesce


class Invoice(models.Model):
    class Status(models.TextChoices):
        ISSUED = "issued", "Issued"
        CANCELED = "canceled", "Canceled"

    number = models.CharField(max_length=50, unique=True)
    customer_name = models.CharField(max_length=150)
    issue_date = models.DateField()
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ISSUED)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["-issue_date", "-id"]

    def __str__(self):
        return f"NF {self.number} - {self.customer_name}"

    @property
    def paid_amount(self) -> Decimal:
        return self.payments.aggregate(
            total=Coalesce(Sum("amount_paid"), Decimal("0.00"))
        )["total"]

    @property
    def outstanding_amount(self) -> Decimal:
        remaining = self.total_amount - self.paid_amount
        return remaining if remaining > 0 else Decimal("0.00")


class Payment(models.Model):
    invoice = models.ForeignKey(Invoice, related_name="payments", on_delete=models.CASCADE)
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2)
    payment_date = models.DateField()

    class Meta:
        ordering = ["-payment_date", "-id"]

    def __str__(self):
        return f"Payment {self.amount_paid} for NF {self.invoice.number}"


class MonthlyReport(models.Model):
    month = models.PositiveSmallIntegerField()
    year = models.PositiveSmallIntegerField()
    total_invoiced = models.DecimalField(max_digits=14, decimal_places=2)
    total_received = models.DecimalField(max_digits=14, decimal_places=2)
    total_outstanding = models.DecimalField(max_digits=14, decimal_places=2)
    generated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-year", "-month", "-generated_at"]
        unique_together = ("month", "year")

    def __str__(self):
        return f"Monthly report {self.month:02d}/{self.year}"
