from django.contrib import admin

from .models import Invoice, MonthlyReport, Payment


class PaymentInline(admin.TabularInline):
    model = Payment
    extra = 1


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = (
        "number",
        "customer_name",
        "issue_date",
        "status",
        "total_amount",
        "paid_amount_display",
        "outstanding_amount_display",
    )
    list_filter = ("status", "issue_date")
    search_fields = ("number", "customer_name", "description")
    inlines = (PaymentInline,)

    @admin.display(description="Paid amount")
    def paid_amount_display(self, obj):
        return obj.paid_amount

    @admin.display(description="Outstanding")
    def outstanding_amount_display(self, obj):
        return obj.outstanding_amount


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("invoice", "amount_paid", "payment_date")
    list_filter = ("payment_date",)
    search_fields = ("invoice__number", "invoice__customer_name")


@admin.register(MonthlyReport)
class MonthlyReportAdmin(admin.ModelAdmin):
    list_display = (
        "month",
        "year",
        "total_invoiced",
        "total_received",
        "total_outstanding",
        "generated_at",
    )
    list_filter = ("year", "month")
