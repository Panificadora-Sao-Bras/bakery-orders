from rest_framework import serializers

from .models import Invoice, MonthlyReport, Payment


class InvoiceSerializer(serializers.ModelSerializer):
    paid_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    outstanding_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Invoice
        fields = (
            "id",
            "number",
            "customer_name",
            "issue_date",
            "total_amount",
            "status",
            "description",
            "paid_amount",
            "outstanding_amount",
        )


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ("id", "invoice", "amount_paid", "payment_date")


class PendingInvoiceSerializer(serializers.ModelSerializer):
    paid_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    outstanding_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Invoice
        fields = (
            "id",
            "number",
            "customer_name",
            "issue_date",
            "total_amount",
            "paid_amount",
            "outstanding_amount",
        )


class MonthlyReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = MonthlyReport
        fields = (
            "id",
            "month",
            "year",
            "total_invoiced",
            "total_received",
            "total_outstanding",
            "generated_at",
        )
